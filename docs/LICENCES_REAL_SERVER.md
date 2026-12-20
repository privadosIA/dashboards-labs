# Licences accepted whole: walk against the real server

For the change `add-licence-whole-acceptance` (veritmo request `dashboards-lab-h3-licence.md`, contract from veritmo `c50faa6b`). The mock does all of this;
only the real server shows its own texts, so write down anything that differs. Use a server that has not accepted these licences yet (a fresh database).

## Path

1. **Models > Video**, the MiniMax H3 entry: press install. The dialog must show together: the licence with its name, `version` (2026-08-02) and link; the
   **territory** sentence (the world except the European Union, the United Kingdom, South Korea and the United States); the **acceptable-use policy** with
   its link; and the **request** sentence with `https://platform.minimax.io/h3-license` as a link (it must open the form, and the dot that closes the
   sentence must not be part of the link). One checkbox says the licence, its policy and the territory conditions are accepted together; the button stays
   disabled until it is ticked. Cancelling installs nothing.
2. Accept: the request carries `accept_licence: "minimax-h3-community"`. After it, the other two H3 entries (and the LoRA) must install **without** the dialog
   (`licence.accepted` is true on all of them). If the server answers 400 `licence_acceptance_required`, write down the exact message.
3. The same for **Krea 2** (`krea2-turbo-q4`, `krea2-community`) and **FLUX.1 Kontext** (`image-edit-flux-kontext-q4`, `flux-dev-non-commercial`) in
   *Models > Image* and *Models > Retouch*. In the private edition also IntoRealism (`krea2-community`, `no_adult`) and Lust (`flux-non-commercial`).
4. **Before accepting, with the model already on disk** (installed, as an older server allowed): `GET /api/generation/options` lists the H3 options and the
   model `available: false` with a reason. In the Retouch engine selector (editor settings, scene starting picture) the engine is not offered and a line under
   it gives the server's reason as it comes. H3 must not be the default anywhere; the *Extend* dialog of a video starts on LTX.
5. **Adults**: label a project for adults (editor settings). Krea 2 / IntoRealism (`no_adult`) and Ideogram must not appear as the style or Retouch engine
   of that project, and switching the project to adult must not leave one of them as the default. Without the label they are offered.

## What to report

Any text the dialog shows differently from the server's (a field it names otherwise, a `request` that ends without the address, a `reason` that is too long
for the line), the exact 400 text, and whether `no_adult` is marked on Krea 2, its fine-tunes and Ideogram in both the catalog and `GET /api/generation/options` (the options list them for every project; the dashboard filters).
