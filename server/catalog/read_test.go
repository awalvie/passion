package catalog

import (
	"slices"
	"strings"
	"testing"
	"testing/fstest"
)

const hangID = "9555c81a-ce5e-4b30-8a0a-159d5852b976"

func mapTree(name string, files map[string]string) Tree {
	fsys := fstest.MapFS{}
	for rel, body := range files {
		fsys[rel] = &fstest.MapFile{Data: []byte(body)}
	}
	return Tree{Name: name, FS: fsys}
}

func readOne(t *testing.T, body string) Exercise {
	t.Helper()
	got, err := Read(mapTree("mine", map[string]string{"movements/hang.yaml": body}))
	if err != nil {
		t.Fatal(err)
	}
	return got[0]
}

func TestReadMapsTheFileKeys(t *testing.T) {
	e := readOne(t, `id: 9555C81A-CE5E-4B30-8A0A-159D5852B976
name: '  Max Hang '
style: timed_reps
tags: [fingers, " ", hangboard]
notes: |-
    Ten seconds on.
source: Eva López
media:
    - url: https://www.youtube.com/watch?v=abc
      thumb_url: https://i.ytimg.com/vi/abc/hqdefault.jpg
    - thumb_url: https://example.com/grip.jpg
sets: 5
rep_seconds: 10
seconds: 300
`)

	f := e.Fields
	switch {
	case e.Slug != "hang" || e.FileID != hangID || e.Path != "movements/hang.yaml":
		t.Fatalf("slug %q, id %q, path %q", e.Slug, e.FileID, e.Path)
	case f.Name != "Max Hang" || f.Kind != "timed_reps":
		t.Fatalf("name %q, kind %q", f.Name, f.Kind)
	case strings.Join(f.Tags, ",") != "fingers,hangboard":
		t.Fatalf("tags %v", f.Tags)
	case f.Notes == nil || *f.Notes != "Ten seconds on." || f.Source == nil || *f.Source != "Eva López":
		t.Fatalf("notes %v, source %v", f.Notes, f.Source)
	case len(f.Media) != 2 || *f.Media[0].URL != "https://www.youtube.com/watch?v=abc" || *f.Media[0].ThumbURL != "https://i.ytimg.com/vi/abc/hqdefault.jpg":
		t.Fatalf("media %+v", f.Media)
	case f.Media[1].URL != nil || *f.Media[1].ThumbURL != "https://example.com/grip.jpg":
		t.Fatalf("an image with no video: %+v", f.Media[1])
	case f.Sets == nil || *f.Sets != 5 || f.RepSeconds == nil || *f.RepSeconds != 10:
		t.Fatalf("sets %v, rep seconds %v", f.Sets, f.RepSeconds)
	case f.DurationSeconds == nil || *f.DurationSeconds != 300 || f.Reps != nil:
		t.Fatalf("duration %v, reps %v", f.DurationSeconds, f.Reps)
	}
}

// The hash must follow the content, not how the file happens to be written.
func TestHashFollowsContent(t *testing.T) {
	base := readOne(t, "id: "+hangID+"\nname: Hang\nstyle: open\n")

	same := []string{
		"id: " + hangID + "\nname: Hang\nstyle: open\ntags: []\n",
		"# a comment\nstyle: open\nname: '  Hang'\nid: " + hangID + "\nnotes: '  '\n",
	}
	for _, body := range same {
		if got := readOne(t, body).Hash; got != base.Hash {
			t.Errorf("%q hashed differently from the same content", body)
		}
	}

	changed := []string{
		"id: " + hangID + "\nname: Hang!\nstyle: open\n",
		"id: " + hangID + "\nname: Hang\nstyle: climbing\n",
		"id: " + hangID + "\nname: Hang\nstyle: open\nsets: 0\n",
	}
	for _, body := range changed {
		if got := readOne(t, body).Hash; got == base.Hash {
			t.Errorf("%q hashed the same as different content", body)
		}
	}

	renamed, err := Read(mapTree("mine", map[string]string{"movements/long_hang.yaml": "id: " + hangID + "\nname: Hang\nstyle: open\n"}))
	if err != nil {
		t.Fatal(err)
	}
	if renamed[0].Hash == base.Hash {
		t.Error("a renamed file hashed the same, so the loader would keep the old slug")
	}
}

func TestReadLadderSetsTheReps(t *testing.T) {
	ladder := "id: " + hangID + "\nname: Hang\nstyle: timed_reps\nsets: 3\nladder: [3, 6, 9]\n"
	for _, body := range []string{ladder, ladder + "reps: 3\n"} {
		f := readOne(t, body).Fields
		if !slices.Equal(f.Ladder, []int{3, 6, 9}) || f.Reps == nil || *f.Reps != 3 {
			t.Fatalf("ladder %v, reps %v", f.Ladder, f.Reps)
		}
	}
}

func TestReadTakesTheTestKey(t *testing.T) {
	body := "id: " + hangID + "\nname: Hang\nstyle: reps_and_sets\n"
	if f := readOne(t, body+"test: reps\n").Fields; f.Test == nil || *f.Test != "reps" {
		t.Fatalf("test %v, want reps", f.Test)
	}
	if f := readOne(t, body).Fields; f.Test != nil {
		t.Fatalf("test %v, want none", f.Test)
	}
	_, err := Read(mapTree("mine", map[string]string{"movements/hang.yaml": body + "test: seconds\n"}))
	if err == nil || !strings.Contains(err.Error(), "test must be load or reps") {
		t.Fatalf("error %v, want a refusal of an unknown metric", err)
	}
}

func TestReadRefuses(t *testing.T) {
	good := "id: " + hangID + "\nname: Hang\nstyle: open\n"
	timed := "id: " + hangID + "\nname: Hang\nstyle: timed_reps\n"
	ladder := timed + "ladder: [3, 6, 9]\n"
	cases := map[string]struct {
		files map[string]string
		want  string
	}{
		"unknown key":     {map[string]string{"movements/hang.yaml": good + "sets_rest: 3\n"}, "line 4: field sets_rest not found"},
		"no id":           {map[string]string{"movements/hang.yaml": "name: Hang\nstyle: open\n"}, "no id:. Run make catalog-ids"},
		"bad id":          {map[string]string{"movements/hang.yaml": "id: 42\nname: Hang\nstyle: open\n"}, `id: "42" is not a uuid`},
		"bad file name":   {map[string]string{"movements/Hang.yaml": good}, "lower case letters"},
		"bad kind":        {map[string]string{"movements/hang.yaml": "id: " + hangID + "\nname: Hang\nstyle: session\n"}, "style must be"},
		"no name":         {map[string]string{"movements/hang.yaml": "id: " + hangID + "\nstyle: open\n"}, "name is required"},
		"negative number": {map[string]string{"movements/hang.yaml": good + "seconds: -1\n"}, "seconds cannot be negative"},
		"script link":     {map[string]string{"movements/hang.yaml": good + "media:\n  - url: javascript:alert(1)\n"}, "media[0] must hold only http or https links"},
		"ladder and reps": {map[string]string{"movements/hang.yaml": ladder + "reps: 5\n"}, "reps must match the ladder"},
		"ladder and time": {map[string]string{"movements/hang.yaml": ladder + "rep_seconds: 10\n"}, "ladder cannot be set with rep_seconds"},
		"zero in ladder":  {map[string]string{"movements/hang.yaml": timed + "ladder: [3, 0, 9]\n"}, "ladder cannot hold a time under 1 second"},
		"untimed ladder":  {map[string]string{"movements/hang.yaml": good + "ladder: [3, 6, 9]\n"}, "ladder only goes with timed_reps"},
		"old per_set":     {map[string]string{"movements/hang.yaml": good + "per_set:\n  - seconds: 3\n"}, "field per_set not found"},
		"two documents":   {map[string]string{"movements/hang.yaml": good + "---\nname: Other\n"}, "more than one document"},
		"empty file":      {map[string]string{"movements/hang.yaml": ""}, "the file is empty"},
		"a subdirectory":  {map[string]string{"movements/hang.yaml": good, "movements/old/pull.yaml": good}, "movements/old: a directory"},
		"no movements":    {map[string]string{"blocks/warm_up.yaml": "name: Warm-up\n"}, "movements"},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			_, err := Read(mapTree("mine", c.files))
			if err == nil || !strings.Contains(err.Error(), c.want) {
				t.Fatalf("error %v, want one mentioning %q", err, c.want)
			}
		})
	}
}

// One owner's trees share one set of rows, so a clash across two trees is a
// clash.
func TestReadFindsClashesAcrossTrees(t *testing.T) {
	a := mapTree("paradigm", map[string]string{"movements/hang.yaml": "id: " + hangID + "\nname: Hang\nstyle: open\n"})

	t.Run("same id", func(t *testing.T) {
		b := mapTree("kettle", map[string]string{"movements/long_hang.yaml": "id: " + hangID + "\nname: Long Hang\nstyle: open\n"})
		_, err := Read(a, b)
		if err == nil || !strings.Contains(err.Error(), "paradigm: movements/hang.yaml and kettle: movements/long_hang.yaml: the same id") {
			t.Fatalf("error %v", err)
		}
	})

	t.Run("same name", func(t *testing.T) {
		b := mapTree("kettle", map[string]string{"movements/hang.yaml": "id: 11111111-1111-4111-8111-111111111111\nname: Hang\nstyle: open\n"})
		_, err := Read(a, b)
		if err == nil || !strings.Contains(err.Error(), "paradigm: movements/hang.yaml and kettle: movements/hang.yaml: the same file name") {
			t.Fatalf("error %v", err)
		}
	})
}

func TestReadReportsEveryBadFile(t *testing.T) {
	_, err := Read(mapTree("mine", map[string]string{
		"movements/a.yaml": "name: A\nstyle: open\n",
		"movements/b.yaml": "name: B\nstyle: open\n",
	}))
	if err == nil || !strings.Contains(err.Error(), "movements/a.yaml") || !strings.Contains(err.Error(), "movements/b.yaml") {
		t.Fatalf("error %v, want both files named", err)
	}
}

func TestReadTakesTheTargetKey(t *testing.T) {
	body := "id: " + hangID + "\nname: Hang\nstyle: timed_reps\n"
	if f := readOne(t, body+"target_pct: 80\n").Fields; f.TargetPct == nil || *f.TargetPct != 80 {
		t.Fatalf("target %v, want 80", f.TargetPct)
	}
	_, err := Read(mapTree("mine", map[string]string{"movements/hang.yaml": body + "target_pct: 200\n"}))
	if err == nil || !strings.Contains(err.Error(), "target_pct must be between 1 and 150") {
		t.Fatalf("error %v, want a refusal of 200", err)
	}
}
