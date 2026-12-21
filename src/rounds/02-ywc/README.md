# Round 02: Zoom Out (YWC)
Each photo starts zoomed in 8x on a focus point and slowly zooms out; tap the right one of 4 answers.
Points per photo: `minPoints` + (`maxPoints` - `minPoints`) x zoom left (full points during `graceSeconds`), minus `wrongPenalty` per wrong guess. A wrong guess crosses out that answer and locks the buttons for `lockoutSeconds`; no answer by full zoom-out + `holdSeconds` = 0.
Score = points earned / (photos x `maxPoints`) x 100. After each photo the full picture and answer are shown.
Edit `content.ts`: `eventName`, the `photos` list (photo path, answer, 4 choices, focus, placeholder emoji), zoom/scoring timings and all text.
TODO: replace the emoji placeholders with real YWC photos in public/private-photos/ (questions must be answerable just by looking).
