# @lab/model-library-kit

The 3D models a dashboard reads from the server: the catalog of the installed models (search, filters, pages, pictures, licence, author and attribution), a viewer and a picker that copies
a model into a project. It knows the server's `/api/models3d/` routes only through two ports the host gives.

| Piece | What it is |
|---|---|
| `MODEL_LIBRARY_PORT` | the packs, the catalog, thumbnails, the file of a model and whether the server has the 3D service (`ModelLibraryPort`) |
| `MODEL_PLACE_PORT` | the models of one place (a project's sources): list, upload, remove, add from the catalog (`ModelPlacePort`); a host with no place gives none |
| `<lab-model-catalog>` | the models, with filters by pack, tag, source and engine; `[pickable]` and `(picked)` |
| `<lab-model-card>` | one model with its picture and data; it opens the viewer |
| `ModelPicker` | `open('the project')`: the catalog in a dialog that adds the picked model to the place |
| `provideModelLibrary({ lang, pageSize? })` | the language (the host's) and the page size |
| `InMemoryModelLibrary`, `InMemoryModelPlace` | ports kept in memory for the examples and the specs |

Texts are in Spanish and English, colours and shapes come from the `--lab-*` tokens the dashboard defines. The size of a model in a scene is its **height**: the 3D scene block
(`@lab/blender-scene-kit`) says so, and hosts the models panel of a project.
