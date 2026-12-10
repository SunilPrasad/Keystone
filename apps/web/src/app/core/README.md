# core

One instance each, used by the whole app (ARC-002):

- the Supabase client (publishable key only)
- session: the signed-in person, current company and team (PLT-009)
- `can()`: the person's abilities in the current team; hides buttons only, the database decides (SEC-001)
- the write queue: one write at a time, "saving…" / "saved" (PLT-020)
- live updates through Supabase Realtime (PLT-016)
