package main

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"os/signal"
	"syscall"

	"github.com/jackc/pgx/v5/pgxpool"

	"passion/server/config"
	"passion/server/db"
	"passion/server/password"
)

// runResetPassword is `passion resetpassword <email>`. The new password is
// the first line on standard input, so it never lands in a shell history or a
// process list.
func runResetPassword(args []string) int {
	if len(args) != 1 {
		fmt.Fprintln(os.Stderr, "usage: passion resetpassword <email>   (the new password on standard input)")
		return 2
	}
	cfg, err := config.Load(os.Getenv("PASSION_CONFIG"))
	if err != nil {
		fmt.Fprintln(os.Stderr, "config:", err)
		return 1
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	pool, err := db.Open(ctx, cfg.Database.URL)
	if err != nil {
		fmt.Fprintln(os.Stderr, "database:", err)
		return 1
	}
	defer pool.Close()

	if err := resetPassword(ctx, pool, args[0], os.Stdin); err != nil {
		fmt.Fprintln(os.Stderr, err)
		return 1
	}
	fmt.Println("Password changed. Every device is signed out.")
	return 0
}

func resetPassword(ctx context.Context, pool *pgxpool.Pool, email string, in io.Reader) error {
	line, err := bufio.NewReader(in).ReadString('\n')
	if err != nil && !(errors.Is(err, io.EOF) && line != "") {
		return errors.New("give the new password on standard input")
	}
	plain := line
	for len(plain) > 0 && (plain[len(plain)-1] == '\n' || plain[len(plain)-1] == '\r') {
		plain = plain[:len(plain)-1]
	}
	if len(plain) < password.MinLength || len(plain) > password.MaxLength {
		return fmt.Errorf("the password must be %d to %d characters", password.MinLength, password.MaxLength)
	}

	hash, err := password.Hash(plain)
	if err != nil {
		return err
	}
	if err := db.SetPassword(ctx, pool, email, hash); errors.Is(err, db.ErrNoAccount) {
		return fmt.Errorf("no account has the email %s", email)
	} else if err != nil {
		return err
	}
	return nil
}
