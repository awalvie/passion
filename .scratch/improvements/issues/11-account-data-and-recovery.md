# What account and data controls does Passion need?

Type: grilling
Status: resolved

## Question

The account API is sign up, sign in, me, grades and sign out. There is no password change, no reset, no export and no deletion. A History export to print was added and then removed (commits 571627c, 33be094), so the owner has a view on export already. What is wanted?

- **Password reset.** By email (needs SMTP config, and likely more code or a dependency), or by an admin CLI (`passion resetpassword <email>`) for a self-hosted server?
- **Change password** on Profile?
- **Export.** Why was the History export removed? Is a full JSON export of the account (for backup and leaving) a different thing and wanted? CSV of climbs and sets too?
- **Delete account** and **edit name or email**: needed now, or only when other climbers use it?

## Options

1. **Recovery only:** change password plus the CLI reset. S to M.
2. **Recovery plus a full JSON export** from Profile. M.
3. **All of it,** with email reset. L, and a new operational dependency (mail).
4. **Nothing now:** the owner runs the server and can fix a password in SQL.

## Recommendation

Option 2. The CLI keeps the server at four dependencies and suits self-hosting; a JSON export is cheap insurance for a year of training data. Deletion and email edit wait for other climbers.

## Unblocks

Backlog item 39.


## Answer

Option 2: a CLI password reset (keeps four server deps, suits self-hosting) and a JSON export. Deletion and email edit wait for other climbers. Consulted: product, Fable.
