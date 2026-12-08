package api

import (
	"errors"
	"maps"
	"net/http"
	"strings"
	"time"

	"passion/server/db"
)

// swagger:model runStartRequest
type runStartRequest struct {
	// A session template to copy now. Leave it out for an open run.
	//
	// example: 01a0bf77-d7e8-76ea-96cc-f09cbca175a3
	Template *string `json:"template"`

	// A scheduled session to run. Its template is copied now, and the day
	// counts as done once the run is finished. Send it instead of template.
	//
	// example: 01a0bf77-d7e8-76ea-96cc-f09cbca175a3
	Scheduled *string `json:"scheduled"`

	// Required for an open run, up to 200 characters. A planned run takes its
	// template's name.
	//
	// example: Open session
	Name string `json:"name"`

	// When it started. Defaults to now.
	StartedAt *time.Time `json:"started_at"`

	// The day it counts on, written YYYY-MM-DD, for a write-up of a day already
	// gone. Defaults to the day of started_at in your time zone.
	//
	// example: 2026-03-07
	LocalDate *string `json:"local_date"`
}

// swagger:model runRequest
type runRequest struct {
	// Up to 200 characters.
	//
	// required: true
	// example: Power
	Name string `json:"name"`

	// The working list, in order.
	Sections []runSectionBody `json:"sections"`

	// required: true
	StartedAt *time.Time `json:"started_at"`

	// The day it counts on, written YYYY-MM-DD.
	//
	// required: true
	// example: 2026-03-07
	LocalDate string `json:"local_date"`

	// What the session timer showed, in seconds.
	//
	// example: 4200
	ElapsedSeconds *int `json:"elapsed_seconds"`

	// Where it happened. A copy of the name, so renaming a gym later changes no
	// past run.
	//
	// example: The Castle
	Place *string `json:"place"`

	// Your weight on the day, in kg, between 20 and 400. null when you did
	// not type one.
	//
	// example: 70.5
	BodyweightKG *float64 `json:"bodyweight_kg"`

	Notes *string `json:"notes"`

	// The revision of the run this body was made from. If the run has moved
	// on since, the write is refused with 409 and the client reads the run
	// again. Left out, nothing is checked.
	//
	// example: 3
	Revision *int `json:"revision"`

	// Read only when the id is new and revision is 0: the run the phone made
	// offline is stored as it is, and copies this template's plan. Leave it
	// out for an open run.
	Template *string `json:"template"`

	// As template, for a run started from a scheduled session. Send one or
	// the other.
	Scheduled *string `json:"scheduled"`

	journalBody
}

// V1's end-of-run journal. Every field is optional.
//
// swagger:model journalBody
type journalBody struct {
	// Sleep quality, 1 to 5.
	//
	// example: 3
	Sleep *int `json:"sleep"`

	// Energy before the session, 1 to 5.
	//
	// example: 4
	Energy *int `json:"energy"`

	// How hard the whole session felt, 1 to 10.
	//
	// example: 7
	RPE *int `json:"rpe"`

	// strength, endurance, technique, projects or general.
	//
	// example: technique
	Focus *string `json:"focus"`

	// indoor or outdoor.
	//
	// example: indoor
	Setting *string `json:"setting"`

	// example: Left hand felt solid.
	WentWell *string `json:"went_well"`

	// example: Start the second set less tired.
	NextFocus *string `json:"next_focus"`
}

// swagger:model runSectionBody
type runSectionBody struct {
	// Up to 200 characters.
	//
	// required: true
	// example: Fingers
	Name string `json:"name"`

	Notes *string `json:"notes"`

	// The section's steps and open choices, in order.
	Items []runItemBody `json:"items"`
}

// An item holds a step or a choice. Send exactly one.
//
// swagger:model runItemBody
type runItemBody struct {
	Step   *runStepBody   `json:"step,omitempty"`
	Choice *runChoiceBody `json:"choice,omitempty"`
}

// A choice nobody has picked from yet. A pick replaces it with steps.
//
// swagger:model runChoiceBody
type runChoiceBody struct {
	// A uuid, unique in the run.
	//
	// required: true
	// example: 01a0bf77-d7e8-76ea-96cc-f09cbca175a3
	ID string `json:"id"`

	choiceBody

	// true once it was skipped without a pick.
	//
	// example: false
	Skipped bool `json:"skipped"`
}

// A step in a run: an exercise's copy, and what happened to it.
//
// swagger:model runStepBody
type runStepBody struct {
	// A uuid, unique in the run. The server writes them for a template's steps.
	// Write one for a step you add.
	//
	// required: true
	// example: 01a0bf77-d7e8-76ea-96cc-f09cbca175a3
	ID string `json:"id"`

	stepBody

	// null until the run reaches it, then done or skipped. Finishing the run
	// skips every step still null that has nothing logged.
	//
	// example: done
	Status *string `json:"status"`

	// Notes written during the run.
	//
	// example: Right shoulder tight.
	RunNotes *string `json:"run_notes"`

	// How long the step took.
	//
	// example: 412
	ElapsedSeconds *int `json:"elapsed_seconds"`

	// The choice a picked step came from, so the pick can be changed. The steps
	// of one pick share it.
	FromChoice *runChoiceBody `json:"from_choice,omitempty"`
}

// swagger:model runResponse
type runResponse struct {
	// example: 01a0bf77-d7e8-76ea-96cc-f09cbca175a3
	ID string `json:"id"`

	// The session template it was copied from. null for an open run.
	Template *string `json:"template"`

	// The scheduled session it was started from, if any.
	Scheduled *string `json:"scheduled"`

	// example: Power
	Name string `json:"name"`

	// The template's sections as they were when the run started. null for an
	// open run. Nothing changes it.
	Plan []sectionBody `json:"plan"`

	// The working list.
	Sections []runSectionBody `json:"sections"`

	StartedAt time.Time `json:"started_at"`

	// The time zone the run's day was worked out in.
	//
	// example: Europe/London
	Timezone string `json:"timezone"`

	// example: 2026-03-07
	LocalDate string `json:"local_date"`

	// null until the run is finished. An unfinished run counts for nothing.
	FinishedAt *time.Time `json:"finished_at"`

	ElapsedSeconds *int    `json:"elapsed_seconds"`
	Place          *string `json:"place"`
	Notes          *string `json:"notes"`

	// Your weight on the day, in kg, between 20 and 400. null when you did
	// not type one.
	//
	// example: 70.5
	BodyweightKG *float64 `json:"bodyweight_kg"`

	// Counts the changes to the body. Send it back with the next body write.
	//
	// example: 3
	Revision int `json:"revision"`

	journalBody

	// Every set logged in the run, by step.
	Sets []setBody `json:"sets"`

	// Every climb logged in the run, in the order they were climbed.
	Climbs []climbBody `json:"climbs"`
}

// swagger:model runSummaryBody
type runSummaryBody struct {
	ID             string     `json:"id"`
	Template       *string    `json:"template"`
	Name           string     `json:"name"`
	LocalDate      string     `json:"local_date"`
	StartedAt      time.Time  `json:"started_at"`
	FinishedAt     *time.Time `json:"finished_at"`
	ElapsedSeconds *int       `json:"elapsed_seconds"`
	Place          *string    `json:"place"`
	BodyweightKG   *float64   `json:"bodyweight_kg"`
	// How hard the session felt, 1 to 10, when the journal says.
	RPE *int `json:"rpe"`
	// How much energy the person had, 1 to 5, when the journal says.
	Energy *int `json:"energy"`
	// The time zone the run's day was worked out in.
	//
	// example: Europe/London
	Timezone string `json:"timezone"`
	// True when the journal, notes or place has anything in it.
	HasJournal bool `json:"has_journal"`
}

// swagger:model runListResponse
type runListResponse struct {
	Runs []runSummaryBody `json:"runs"`
}

// swagger:route GET /api/v1/runs runs listRuns
//
// # List your runs
//
// Finished or not, newest day first. With finished=false, only the runs still
// open.
//
//	Parameters:
//	  + name: finished
//	    in: query
//	    description: Send false to list only runs that are still open.
//	    type: boolean
//	Security:
//	  bearer:
//	Responses:
//	  200: runListResponse
//	  401: unauthenticated
func (s *Server) listRuns(w http.ResponseWriter, r *http.Request, who db.Authenticated) {
	list, err := db.ListRuns(r.Context(), s.pool, who.AccountID, r.URL.Query().Get("finished") == "false")
	if s.failed(w, err) {
		return
	}

	out := runListResponse{Runs: make([]runSummaryBody, 0, len(list))}
	for _, run := range list {
		out.Runs = append(out.Runs, runSummaryBody{
			ID:             run.ID,
			Template:       run.Template,
			Name:           run.Name,
			LocalDate:      run.LocalDate.Format(time.DateOnly),
			StartedAt:      run.StartedAt,
			Timezone:       run.Timezone,
			FinishedAt:     run.FinishedAt,
			ElapsedSeconds: run.ElapsedSeconds,
			Place:          run.Place,
			BodyweightKG:   run.BodyweightKG,
			RPE:            run.RPE,
			Energy:         run.Energy,
			HasJournal:     run.HasJournal,
		})
	}
	writeJSON(w, http.StatusOK, out)
}

// swagger:route POST /api/v1/runs runs startRun
//
// # Start a run
//
// With a template, the run copies it now, so editing the template later never
// reaches the run. Without one, it is an open run that starts empty. A
// write-up of a day already gone sends that day as local_date.
//
//	Security:
//	  bearer:
//	Responses:
//	  201: runResponse
//	  401: unauthenticated
//	  422: validationFailed
func (s *Server) startRun(w http.ResponseWriter, r *http.Request, who db.Authenticated) {
	var req runStartRequest
	if !decodeJSON(w, r, &req) {
		return
	}

	problems := map[string]string{}
	start := db.RunStart{Template: req.Template, Scheduled: req.Scheduled, Name: req.Name, StartedAt: time.Now()}
	if req.StartedAt != nil {
		start.StartedAt = *req.StartedAt
	}
	if req.LocalDate != nil {
		day, ok := parseDay(*req.LocalDate, "local_date", problems)
		if ok {
			start.LocalDate = &day
		}
	}
	start, more := start.Clean()
	maps.Copy(problems, more)
	if len(problems) > 0 {
		writeFieldErrors(w, problems)
		return
	}

	run, err := db.StartRun(r.Context(), s.pool, who.AccountID, start)
	switch {
	case errors.Is(err, db.ErrNoSessionTemplate):
		writeFieldErrors(w, map[string]string{"template": "is not a session template you can see"})
		return
	case errors.Is(err, db.ErrNoScheduledSession):
		writeFieldErrors(w, map[string]string{"scheduled": "is not a scheduled session of yours"})
		return
	case err != nil:
		writeInternal(w, s.log, err)
		return
	}
	writeJSON(w, http.StatusCreated, toRunResponse(run))
}

// swagger:route GET /api/v1/runs/{id} runs readRun
//
// # Read a run
//
//	Security:
//	  bearer:
//	Responses:
//	  200: runResponse
//	  401: unauthenticated
//	  404: notFound
func (s *Server) readRun(w http.ResponseWriter, r *http.Request, who db.Authenticated) {
	run, err := db.GetRun(r.Context(), s.pool, who.AccountID, r.PathValue("id"))
	if s.failed(w, err, db.ErrNoRun) {
		return
	}
	writeJSON(w, http.StatusOK, toRunResponse(run))
}

// swagger:route PUT /api/v1/runs/{id} runs updateRun
//
// # Replace a run
//
// Sets everything but the plan, the template and the finish. With a new id and
// revision 0 it makes the run instead, so a phone with no signal can start one
// and send it later; sending it twice makes one run. A field left out
// or sent as null is cleared. A finished run can still be changed. A body made
// from an older revision is refused with 409, so it cannot delete what another
// device logged.
//
//	Security:
//	  bearer:
//	Responses:
//	  200: runResponse
//	  401: unauthenticated
//	  404: notFound
//	  409: conflict
//	  422: validationFailed
func (s *Server) updateRun(w http.ResponseWriter, r *http.Request, who db.Authenticated) {
	var req runRequest
	if !decodeJSONUpTo(w, r, &req, maxSessionBodyBytes) {
		return
	}

	problems := map[string]string{}
	f := req.fields()
	if req.StartedAt == nil {
		problems["started_at"] = "is required"
	} else {
		f.StartedAt = *req.StartedAt
	}
	if day, ok := parseDay(req.LocalDate, "local_date", problems); ok {
		f.LocalDate = day
	}
	f, more := f.Clean()
	maps.Copy(problems, more)
	if len(problems) > 0 {
		writeFieldErrors(w, problems)
		return
	}

	var start db.RunStart
	creating := req.Revision != nil && *req.Revision == 0
	if creating {
		start, more = db.RunStart{Template: req.Template, Scheduled: req.Scheduled, Name: f.Name, StartedAt: f.StartedAt}.Clean()
		maps.Copy(problems, more)
		if len(problems) > 0 {
			writeFieldErrors(w, problems)
			return
		}
		made, err := db.CreateRun(r.Context(), s.pool, who.AccountID, r.PathValue("id"), start, f)
		switch {
		case err == nil:
			writeJSON(w, http.StatusOK, toRunResponse(made))
			return
		case errors.Is(err, db.ErrNoSessionTemplate):
			writeFieldErrors(w, map[string]string{"template": "is not a session template you can see"})
			return
		case errors.Is(err, db.ErrNoScheduledSession):
			writeFieldErrors(w, map[string]string{"scheduled": "is not a scheduled session of yours"})
			return
		case !errors.Is(err, db.ErrRunExists):
			writeInternal(w, s.log, err)
			return
		}
	}

	updated, err := db.UpdateRun(r.Context(), s.pool, who.AccountID, r.PathValue("id"), f)
	if errors.Is(err, db.ErrStaleRun) {
		writeError(w, http.StatusConflict, CodeConflict, "This run changed on another device. Read it again.")
		return
	}
	if s.failed(w, err, db.ErrNoRun) {
		return
	}
	writeJSON(w, http.StatusOK, toRunResponse(updated))
}

// swagger:route POST /api/v1/runs/{id}/finish runs finishRun
//
// # Finish a run
//
// Every step still null becomes skipped, or done if it has sets or climbs.
// Finishing twice keeps the first time.
//
//	Security:
//	  bearer:
//	Responses:
//	  200: runResponse
//	  401: unauthenticated
//	  404: notFound
func (s *Server) finishRun(w http.ResponseWriter, r *http.Request, who db.Authenticated) {
	run, err := db.FinishRun(r.Context(), s.pool, who.AccountID, r.PathValue("id"))
	if s.failed(w, err, db.ErrNoRun) {
		return
	}
	writeJSON(w, http.StatusOK, toRunResponse(run))
}

// swagger:route DELETE /api/v1/runs/{id} runs deleteRun
//
// # Delete a run
//
// Removes one of your runs with everything logged in it.
//
//	Security:
//	  bearer:
//	Responses:
//	  204: description: Deleted
//	  401: unauthenticated
//	  404: notFound
func (s *Server) deleteRun(w http.ResponseWriter, r *http.Request, who db.Authenticated) {
	err := db.DeleteRun(r.Context(), s.pool, who.AccountID, r.PathValue("id"))
	if s.failed(w, err, db.ErrNoRun) {
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// parseDay reads a date written YYYY-MM-DD, and records a problem under key.
func parseDay(s, key string, problems map[string]string) (time.Time, bool) {
	day, err := time.Parse(time.DateOnly, strings.TrimSpace(s))
	if err != nil {
		problems[key] = "must be a date, written 2026-03-07"
		return time.Time{}, false
	}
	return day, true
}

// parseRange reads the from and to days of a list, both included. It answers
// a bad range, and says whether the handler goes on.
func parseRange(w http.ResponseWriter, r *http.Request) (from, to time.Time, ok bool) {
	problems := map[string]string{}
	query := r.URL.Query()
	from, okFrom := parseDay(query.Get("from"), "from", problems)
	to, okTo := parseDay(query.Get("to"), "to", problems)
	if okFrom && okTo && to.Before(from) {
		problems["to"] = "must be on or after from"
	}
	if len(problems) > 0 {
		writeFieldErrors(w, problems)
		return from, to, false
	}
	return from, to, true
}

func (req runRequest) fields() db.RunFields {
	return db.RunFields{
		Name:           req.Name,
		Body:           toRunBody(req.Sections),
		ElapsedSeconds: req.ElapsedSeconds,
		Place:          req.Place,
		Notes:          req.Notes,
		BodyweightKG:   req.BodyweightKG,
		Journal:        db.Journal(req.journalBody),
		Revision:       req.Revision,
	}
}

func toRunBody(sections []runSectionBody) db.RunBody {
	out := db.RunBody{Sections: make([]db.RunSection, 0, len(sections))}
	for _, s := range sections {
		items := make([]db.RunItem, 0, len(s.Items))
		for _, item := range s.Items {
			var next db.RunItem
			if item.Step != nil {
				step := item.Step.runStep()
				next.Step = &step
			}
			if item.Choice != nil {
				choice := item.Choice.runChoice()
				next.Choice = &choice
			}
			items = append(items, next)
		}
		out.Sections = append(out.Sections, db.RunSection{Name: s.Name, Notes: s.Notes, Items: items})
	}
	return out
}

func (s runStepBody) runStep() db.RunStep {
	step := db.RunStep{
		ID:             s.ID,
		Step:           s.step(),
		Status:         s.Status,
		RunNotes:       s.RunNotes,
		ElapsedSeconds: s.ElapsedSeconds,
	}
	if s.FromChoice != nil {
		choice := s.FromChoice.runChoice()
		step.FromChoice = &choice
	}
	return step
}

func (c runChoiceBody) runChoice() db.RunChoice {
	return db.RunChoice{ID: c.ID, Choice: c.choice(), Skipped: c.Skipped}
}

func toRunChoiceBody(c db.RunChoice) runChoiceBody {
	return runChoiceBody{ID: c.ID, choiceBody: toChoiceBody(c.Choice), Skipped: c.Skipped}
}

func toRunSectionBodies(b db.RunBody) []runSectionBody {
	sections := make([]runSectionBody, 0, len(b.Sections))
	for _, s := range b.Sections {
		items := make([]runItemBody, 0, len(s.Items))
		for _, item := range s.Items {
			var out runItemBody
			if st := item.Step; st != nil {
				step := runStepBody{
					ID:             st.ID,
					stepBody:       toStepBody(st.Step),
					Status:         st.Status,
					RunNotes:       st.RunNotes,
					ElapsedSeconds: st.ElapsedSeconds,
				}
				if st.FromChoice != nil {
					choice := toRunChoiceBody(*st.FromChoice)
					step.FromChoice = &choice
				}
				out.Step = &step
			}
			if item.Choice != nil {
				choice := toRunChoiceBody(*item.Choice)
				out.Choice = &choice
			}
			items = append(items, out)
		}
		sections = append(sections, runSectionBody{Name: s.Name, Notes: s.Notes, Items: items})
	}
	return sections
}

func toRunResponse(run db.Run) runResponse {
	var plan []sectionBody
	if run.Plan != nil {
		plan = toSectionBodies(*run.Plan)
	}
	j := run.Journal
	return runResponse{
		ID:             run.ID,
		Template:       run.Template,
		Scheduled:      run.Scheduled,
		Name:           run.Name,
		Plan:           plan,
		Sections:       toRunSectionBodies(run.Body),
		StartedAt:      run.StartedAt,
		Timezone:       run.Timezone,
		LocalDate:      run.LocalDate.Format(time.DateOnly),
		FinishedAt:     run.FinishedAt,
		ElapsedSeconds: run.ElapsedSeconds,
		Place:          run.Place,
		Notes:          run.Notes,
		BodyweightKG:   run.BodyweightKG,
		Revision:       run.Revision,
		journalBody:    journalBody(j),
		Sets:           toSetBodies(run.Sets),
		Climbs:         toClimbBodies(run.Climbs),
	}
}
