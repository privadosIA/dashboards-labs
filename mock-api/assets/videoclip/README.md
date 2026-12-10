# Samples of the videoclip

Real answers of the server (made on 2026-12-10 with `continuity: continuous`, from veritmo commit `58bf170c`), kept here as the shape the mock follows:

- `chop-project-continuous.json`: the answer of the dry run of `POST …/chop/project` (5 pieces: pieces 1 and 4 carry `cast`, 2, 3 and 5 carry `continues`).
- `scenes-depends-on-retouch.json`: `parsed.scenes` of the project's config (`retouch`, `depends_on` inside a piece and across pieces) and `defaults.retouch`.

Note: `chop-project-continuous.json` predates `chain_clips` (veritmo 81953437). The mock adds it to each piece of a continuous project (`pieces[].chain_clips`: the clips the
piece's chain has after it), takes the request field `chain_clips` (0 or absent: 4, as the server says; a negative number is a 422 naming it) and adds the warning "piece N starts again from its own
picture: the chain before it had M clips" when a chain restarts for that reason.
