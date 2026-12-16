<!-- specgate:start -->
## SpecGate Quality Gate Rules

Before implementing any feature in this repository, you MUST follow these rules:

1. **No Guessing / No Hallucination**: Never invent undocumented fields, states, or behaviors. If the spec is ambiguous or missing details, stop and ask or update the spec first.
2. **Option-First Clarification with Trade-Offs (No Open-Ended Prompts)**: When asking the user to clarify requirements, pick a tech stack, or confirm spec details, **do NOT ask open-ended free-text questions or bare option lists without context**. Before presenting the choices, briefly display each option's **Pros, Cons, and Impact on downstream design/implementation** (e.g., via a concise comparison table or bullet points) so the user and developer stay aligned on the consequences. Then present concrete choices with the **recommended option first** (using your interactive choice/question UI tool if available, or numbered options otherwise).
3. **Cover All 5 UI States**: Every UI feature must explicitly handle `Normal`, `Empty`, `Loading`, `Error`, and `Boundary` states as specified in `ui.md` (or `spec.md` in lite profile).
4. **Human-Readable Mock Review & Approval**: Do NOT ask the user about internal CLI checks or files (`specgate lint`, `specgate approve-mock`, `mock-approved.yaml`, etc.). Instead, show a concrete UI mock/preview or plain-language summary of the screen and its 5 states, and ask the user to approve the design. Only **after** the user approves, run `specgate approve-mock <slug>` yourself before starting production implementation.
5. **Silent Pre-Implementation Gate**: Before writing application code, run `specgate lint --stage dev` yourself and confirm **0 errors** (only surface actionable design gaps to the user, never raw gate mechanics).
6. **Deterministic Code Verification (No LLM-Only Review)**: After writing or modifying application code, never rely solely on LLM reading. Always run the project's deterministic static analysis, type-checking, dependency inspection, and test tools for the target stack (e.g., Python: `ruff`, `mypy`, `pytest`, `pydeps`; TypeScript/JS: `tsc`, `eslint`, unit tests; Rust: `cargo check`, `cargo clippy`, `cargo test`; Go: `go vet`, `go test`) and verify passing output before reporting completion.
<!-- specgate:end -->
