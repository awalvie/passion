package main

import (
	"strings"
	"testing"

	"passion/server/db"
	"passion/server/db/dbtest"
	"passion/server/password"
)

func TestResetPassword(t *testing.T) {
	ctx := t.Context()
	pool := dbtest.Pool(t)
	old, _ := password.Hash("old password here")
	account, err := db.CreateAccount(ctx, pool, "ada@example.com", old, "Ada", "UTC")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `INSERT INTO auth_token (account_id, token_hash, expires_at) VALUES ($1, '\x01', now() + interval '1 day')`, account.ID); err != nil {
		t.Fatal(err)
	}

	if err := resetPassword(ctx, pool, " ADA@example.com ", strings.NewReader("brand new password\n")); err != nil {
		t.Fatalf("reset: %v", err)
	}

	got, err := db.AccountByEmail(ctx, pool, "ada@example.com")
	if err != nil {
		t.Fatal(err)
	}
	if password.Verify(got.PasswordHash, "brand new password") != nil {
		t.Fatal("the new password does not sign in")
	}
	if password.Verify(got.PasswordHash, "old password here") == nil {
		t.Fatal("the old password still signs in")
	}
	var tokens int
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM auth_token WHERE account_id = $1`, account.ID).Scan(&tokens); err != nil || tokens != 0 {
		t.Fatalf("%d sign-ins left (%v), want every device signed out", tokens, err)
	}
}

func TestResetPasswordRefusals(t *testing.T) {
	ctx := t.Context()
	pool := dbtest.Pool(t)
	hash, _ := password.Hash("old password here")
	if _, err := db.CreateAccount(ctx, pool, "ada@example.com", hash, "Ada", "UTC"); err != nil {
		t.Fatal(err)
	}

	if err := resetPassword(ctx, pool, "nobody@example.com", strings.NewReader("long enough password\n")); err == nil {
		t.Fatal("reset an account that does not exist")
	}
	if err := resetPassword(ctx, pool, "ada@example.com", strings.NewReader("short\n")); err == nil {
		t.Fatal("accepted a password under the minimum length")
	}
	if err := resetPassword(ctx, pool, "ada@example.com", strings.NewReader("")); err == nil {
		t.Fatal("accepted an empty input")
	}
	got, _ := db.AccountByEmail(ctx, pool, "ada@example.com")
	if password.Verify(got.PasswordHash, "old password here") != nil {
		t.Fatal("a refused reset changed the password")
	}
}
