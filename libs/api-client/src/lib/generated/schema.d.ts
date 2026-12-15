/**
 * GENERATED from contract/openapi.yaml by scripts/generate-client.mjs. Do not edit by hand:
 * change the contract (in the server's repository), sync it and run `npm run client:generate`.
 */

export interface paths {
    "/api/health": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Checks that the server is alive (no token needed) */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Server is alive. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** @example ok */
                            status?: string;
                        };
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/openapi.json": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** This description of the API in OpenAPI format */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description OpenAPI 3.0 document. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": Record<string, never>;
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists the projects
         * @description A query on the database: no folder is read. It can be paged, sorted and searched (`limit`, `offset`, `sort`, `q` in the id and the name, without regard to case); with none of them it answers every project in the order of the id. `400` for a value that is not valid. Each project says who made it in `client` (the `client:` of its `scenes.yaml`; `embedded` if it has none, and `unknown` for a managed one) and, if it comes from the generation API, its `kind` (`generation`, `image_edit` or `video_edit`); with `managed=include` managed projects appear in the list and `client=a,b` keeps only those clients. Id, declared name, mode (`video`, `images` or `music`), scene count and the `adult` label; a music project also reports `track_count`. If the YAML cannot be read, `invalid` and `error`. The server starts censored: projects marked `adult: true` do not appear (and cannot be requested: they answer 404 like a nonexistent one); with `--strict`, neither do those not marked `adult: false`.
         */
        get: {
            parameters: {
                query?: {
                    /** @description `include` also lists the generation API projects (`api-gen-`, `api-edit-`, `api-vid-`, `api-m3d-`) as ordinary projects, with their `client` and `kind`; `all` lists those and the animations of the music mode (`api-mm-`, `kind: music_motion`; `project_kind` in the clips) too. Without it neither is listed. `include` answers exactly what it always did and never lists an animation. Any other value is a 400 that names `include` and `all`. An animation has a project from its first render, so it is listed by the project-based listings from then on; `GET /api/clients` counts every animation. */
                    managed?: components["parameters"]["ManagedInclude"];
                    /** @description Comma-separated list of clients (client names, `embedded` or `unknown`): only the items of those clients appear. A name that is not valid is a 400. */
                    client?: components["parameters"]["ClientFilter"];
                    /** @description Keeps only the projects made from a song of this music project (the videoclips of a chopped song; see `song` of the answer). */
                    song_project?: string;
                    /** @description Keeps only the projects made from this track. */
                    song_track?: string;
                    /** @description Keeps only the projects made from this variant of the song (0 or more; a value that is not a number is a `400`). The three `song_*` parameters narrow the list one by one: send all three for one song. */
                    song_variant?: number;
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description `id` (the default), `name` or `updated_at`; a `-` before it reverses the order. */
                    sort?: string;
                    /** @description A text searched, without regard to case, in the text fields the list names. It combines with the filters the list has. */
                    q?: components["parameters"]["ListQuery"];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description List of projects. With a page parameter the headers `X-Total-Count` and `Link` say how many there are and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProjectSummary"][];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /** Creates a project with a valid starter scenes.yaml */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description Project identifier (folder name). */
                        id: string;
                        /** @description Optional: the dashboard that makes the project; stored as `client:` in its `scenes.yaml` and shown in the listings. Without it nothing is stored (the project is `embedded`). A name that is not valid gives a 422. */
                        client?: string;
                    };
                };
            };
            responses: {
                201: components["responses"]["CreatedId"];
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Reads one project as the list shows it */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The project. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProjectSummary"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        /**
         * Deletes the project, including its tmp/ and out/
         * @description A generation API project (`api-gen-`, `api-edit-`, `api-vid-`) is not deleted here: it answers 400 saying which endpoint deletes it (`DELETE /api/generations/{id}`, `/api/image-edits/{id}` or `/api/video-edits/{id}`) and touches nothing.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Project deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        options?: never;
        head?: never;
        /**
         * Changes the name, the client or the adult label of a project
         * @description Sends the fields to change among `name` (the declared `project` name), `client` (a client name, or `null` or an empty text to remove it) and `adult` (`true`, `false` or `null` to remove the label). They are written in the definition as a save does, keeping its comments and its order, and the text they replace is kept as a version. `400` naming a field that cannot be changed this way, `404` for an unknown project, `409` while the project has an active or queued run, `422` for a value the loader refuses. A project of the generation API or of the music mode (`api-gen-`, `api-edit-`, `api-vid-`, `api-m3d-`, `api-mm-`) keeps its label in its own record too, so a body with `client` for one of them is `400` and names the route of its kind (`PATCH /api/generations/{id}`, `/api/image-edits/{id}`, `/api/video-edits/{id}`, `/api/models3d/generations/{id}` or `/api/music-motion/pieces/{id}`); `name` and `adult` of those projects are still accepted here.
         */
        patch: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        name?: string;
                        client?: string | null;
                        adult?: boolean | null;
                    };
                };
            };
            responses: {
                /** @description The project, as it is now. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProjectSummary"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        trace?: never;
    };
    "/api/projects/{id}/versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists the versions of the definition of a project, newest first
         * @description Every save that changes the definition (`PUT .../config`, a patch, a fix applied by a review or a run, the extension of a clip, a restore) keeps the text it replaces as a version, with its date and the reason (`save`, `patch`, `fix`, `run`, `extend`, `restore` or `import`). The 20 newest are kept; the `scenes.yaml.bak` files that existed are imported as versions. It can be paged (`limit`, `offset`, `sort=version`).
         */
        get: {
            parameters: {
                query?: {
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description `version` (newest first by default); a `-` before it reverses the order. */
                    sort?: string;
                };
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The versions. With a page parameter the headers `X-Total-Count` and `Link` say how many there are and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProjectVersion"][];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/versions/{version}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Reads the text of a version of the definition */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    version: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The version with its text in `yaml`. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ProjectVersionText"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/versions/{version}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Makes a version the definition of the project
         * @description After the validation any save passes (`422` when the text no longer is valid, nothing changes); the text it replaces is kept as a version (reason `restore`). `404` for an unknown version, `409` while the project has an active or queued run.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    version: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Restored. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** @description The version that was restored. */
                            restored: number;
                            project: components["schemas"]["ProjectSummary"];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/duplicate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Duplicates the project (scenes.yaml only) */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        new_id: string;
                    };
                };
            };
            responses: {
                201: components["responses"]["CreatedId"];
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Downloads the project (dataset or package)
         * @description `format=dataset` (the default) writes the scenes (video or images) or the songs (music) in the format the import reads: a JSON of `[id, title, lora_info, full_prompt]` tuples, where `full_prompt` carries the scene text and the `Dialogue:`, `Negative:` (the scene's and the project's), `Motion:`, `Seed:`, `Speed:`, `Silence:` and `Variants:` lines (for music, `Lyrics:`, `Language:`, `BPM:`, `Duration:`, `Key:`, `Time signature:`, `Seed:` and `Variants:`). The project's subject prompt is prepended to each scene, and the style prefix and the voice are merged into each song. What the format cannot carry (models, voice, resolution, animation, camera and look, own images, mixes, favorites, songs made from other songs) is listed in the `X-Export-Notes` header (URL-encoded JSON); `X-Export-Count` says how many entries were written. `format=zip` downloads the complete package: `scenes.yaml` (all settings), the `sources/` files, a README (`README.txt`) and the recipe (`RECIPE.md` to read and `recipe.json` for the program: the models, voice and LoRA it uses with their catalog and download link, the settings it generates with, and whether they still follow the catalog's recommended ones), without the models or the generated output (`out/`, `tmp/`). It is imported with `/api/import/package/preview` and `/confirm`. An unknown format answers 400; a project with no scenes or songs cannot be exported as a dataset (422).
         */
        get: {
            parameters: {
                query?: {
                    format?: "dataset" | "zip";
                    /** @description Language of the recipe inside the zip. */
                    lang?: "es" | "en";
                    /** @description `format=zip` only: the `sources/` go without the recipe their pictures, videos or songs carry (`all` also without the text of the parameters). `400` for another value. */
                    strip?: "true" | "all";
                };
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The downloadable file. */
                200: {
                    headers: {
                        "Content-Disposition"?: string;
                        /** @description Dataset only: JSON list of what is not carried over, URL-encoded. */
                        "X-Export-Notes"?: string;
                        /** @description Dataset only: entries written. */
                        "X-Export-Count"?: number;
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": string[][];
                        "application/zip": string;
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/review/vision-models": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Vision models Ollama has
         * @description Lists the Ollama models able to read images, from smallest to largest. None is chosen automatically: the user decides which one judges the frames of a review.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The models. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            models?: string[];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                /** @description Ollama is unreachable. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/reviews": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Reviews of the project, newest first */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Each review with how many findings it has and how many are pending. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ReviewSummary"][];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        /**
         * Analyses the project's animated clips (or creates an empty review)
         * @description Starts the analysis in the background and answers 202 with the review (`state: analyzing`, with `done` of `total` clips): poll it with `GET /api/reviews/{rid}`. For each animated clip that exists in `tmp/` it measures colour drift and sharpness frame by frame and, if `model` is given (an Ollama vision model), asks it whether people are deformed; each problem is a finding with its proposed fix and a frame as evidence. The model is unloaded from Ollama when finished. Without `model` it only measures. With `analyze: false` it creates an empty review (201) for the user's own findings. 409 if the project is already being analysed or has an active run; 422 if there are no animated clips yet.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        model?: string;
                        /** @default true */
                        analyze?: boolean;
                    };
                };
            };
            responses: {
                /** @description Empty review created. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Analysis started. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Review"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/reviews/{rid}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A review with its findings
         * @description Reading it refreshes the state of running tasks from the state of their runs.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Review identifier. */
                    rid: components["parameters"]["ReviewId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The review and its findings. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            review?: components["schemas"]["Review"];
                            findings?: components["schemas"]["Finding"][];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        /**
         * Deletes a review and its frames
         * @description 409 if it is being analysed or has running tasks.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Review identifier. */
                    rid: components["parameters"]["ReviewId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/reviews/delete": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Deletes several reviews
         * @description With `ids`, those reviews; with a filter (`project`, `before` in RFC 3339), those that match it. They cannot be mixed. Reviews being analysed or with running tasks are not deleted and are returned in `skipped_active`.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        ids?: string[];
                        project?: string;
                        /** Format: date-time */
                        before?: string;
                    };
                };
            };
            responses: {
                /** @description Result. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            deleted?: number;
                            skipped_active?: string[];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/reviews/{rid}/findings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Adds a finding of the user's own (what the user saw)
         * @description Requires `scene` and `description`; `from_seconds`, `severity` (0 to 10) and `fix` are optional. Without `fix` the proposal is to redo the scene with a different seed. The fixes are `trim` (`seconds`), `reseed` (`seed`), `motion_prompt` (`motion_prompt`) and `prompt` (`prompt`).
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Review identifier. */
                    rid: components["parameters"]["ReviewId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        scene: string;
                        description: string;
                        from_seconds?: number;
                        severity?: number;
                        fix?: components["schemas"]["Fix"];
                    };
                };
            };
            responses: {
                /** @description The finding. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Finding"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/reviews/{rid}/findings/{fid}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Changes a finding's fix, skips it or edits its text
         * @description Accepts `fix`, `description`, `severity`, `from_seconds` and `skipped`. 409 while its task is running.
         */
        patch: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Review identifier. */
                    rid: components["parameters"]["ReviewId"];
                    /** @description Finding identifier. */
                    fid: components["parameters"]["FindingId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        fix?: components["schemas"]["Fix"];
                        description?: string;
                        severity?: number;
                        from_seconds?: number;
                        skipped?: boolean;
                    };
                };
            };
            responses: {
                /** @description The finding. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Finding"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        trace?: never;
    };
    "/api/reviews/{rid}/findings/{fid}/frame": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The frame that proves a finding */
        get: {
            parameters: {
                query?: {
                    /** @description Ticket from `POST /api/auth/ticket`, for clients that cannot send headers. */
                    ticket?: components["parameters"]["Ticket"];
                };
                header?: never;
                path: {
                    /** @description Review identifier. */
                    rid: components["parameters"]["ReviewId"];
                    /** @description Finding identifier. */
                    fid: components["parameters"]["FindingId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description A PNG. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "image/png": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/reviews/{rid}/findings/{fid}/suggest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Proposes a smoother motion for the scene
         * @description Asks the local text model (on CPU, like the prompt assistant) for a smoother `motion_prompt` based on what was seen. It is only a proposal: it changes nothing. 409 with an active run.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Review identifier. */
                    rid: components["parameters"]["ReviewId"];
                    /** @description Finding identifier. */
                    fid: components["parameters"]["FindingId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The proposal. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            motion_prompt?: string;
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/reviews/{rid}/tasks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Runs fixes as tasks
         * @description For each finding (`finding_ids`, or all pending ones) it applies its fix to `scenes.yaml` (with a backup the first time and preserving comments) and queues a run limited to its scene. The finding becomes `running` and then `done` or `failed` according to the run. 409 if the project already has an active or queued run.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Review identifier. */
                    rid: components["parameters"]["ReviewId"];
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        finding_ids?: string[];
                        gpu?: string;
                    };
                };
            };
            responses: {
                /** @description Tasks started. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            started?: {
                                finding_id?: string;
                                run_id?: string;
                            }[];
                            skipped?: {
                                finding_id?: string;
                                reason?: string;
                            }[];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/config": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The project's YAML and its structured form
         * @description Saving validates the YAML with the same rules as a run (and that the
         *     models and sources it names exist). Fields that were added to
         *     `scenes.yaml` and that this description does not detail field by field:
         *
         *     - **Fades between scenes (video):** `defaults.transition_seconds`
         *       (0 to 2; 0 or absent = cuts) and `transition_seconds` in a
         *       scene (the fade it enters with from the previous one; it overrides the
         *       project's and 0 is a cut). Fades overlap the scenes, so
         *       the video ends up shorter by the sum of the fades. `transition`
         *       (in `defaults` and in a scene) picks the type (`fade` by default,
         *       `fadeblack`, `fadewhite`, `dissolve`, `wipeleft`, `wiperight`, `wipeup`,
         *       `wipedown`, `slideleft`, `slideright`, `slideup`, `slidedown`,
         *       `circleopen`, `circleclose`, `radial`, `pixelize`, or a shader transition of HyperFrames
         *       written `shader:<name>`: `shader:domain-warp`, `shader:ridged-burn`, `shader:whip-pan`,
         *       `shader:sdf-iris`, `shader:ripple-waves`, `shader:gravitational-lens`,
         *       `shader:cinematic-zoom`, `shader:chromatic-split`, `shader:glitch`,
         *       `shader:swirl-vortex`, `shader:thermal-distortion`, `shader:flash-through-white`,
         *       `shader:cross-warp-morph`, `shader:light-leak`: drawn by Chrome, a plain crossfade
         *       with a warning if it cannot be). `transition_accent` (`#rrggbb` or `#rgb`, in `defaults`
         *       and in a scene; the scene's wins) is the glow colour of a shader transition (HyperFrames'
         *       orange without it); `422` for another value.
         *     - **Video scenes:** `clip` (an own video from `sources/` instead of
         *       generating and animating an image) with `clip_speed` (video speed, 0.25 to 4; empty = automatic),
         *       `clip_start` and `clip_end` (seconds
         *       from the start of the file, optional) to use only a part; `clip_audio: true` keeps
         *       the sound of that part under the scene (-18 dB; by default a clip's sound is dropped); with
         *       `animate: true` they also apply, and count from the start of the
         *       animation and only in its forward part;
         *       it cannot be combined with `image`, `animate`, `motion_prompt`, `animation` or
         *       `render`.
         *     - **Video and image scenes:** `image` (an own image from
         *       `sources/`, video only), `init_image` and `strength` (img2img: starting
         *       from an image in `sources/`), `motion.type` also `rotate_cw` and
         *       `rotate_ccw`, and each scene's own quality: `render`
         *       (`resolution`, `steps`, `cfg_scale`) and `animation` (`resolution`,
         *       `frames`, `steps`, only if the scene animates), all optional; if
         *       missing, the project's value applies.
         *     - **Motion graphics with the catalog parts (video):** besides
         *       `motion_graphic` (the page is written by the model), a scene can
         *       be made from a part of the catalog at `GET /api/music-motion/catalog`:
         *       `motion_part` (the part's name, or `auto` to let the model pick
         *       one from `motion_graphic`), `motion_params` (its parameters, within
         *       the catalog's limits), `motion_text` (up to 120 characters, a line
         *       on the verse layer for the whole scene) and `motion_bpm` (40 to 240). Without
         *       a model or a song: the page comes from the part, the project's design and a
         *       fixed tempo clock. The `defaults.motion` block carries `bpm` (default
         *       120) and `design` (the same fields as a piece's design: `dark`,
         *       `light`, `accent`, `display`, `body`, `default_mode`, `modes`, `concept`,
         *       `verse_style` and `hit_style`); without a design a fallback palette is chosen
         *       from the words of `subject_prompt`. `motion_part` cannot be combined with
         *       `image`, `init_image`, `clip`, `animate`, `motion_prompt`, `animation` or
         *       `render`, and `motion_params`, `motion_text` and `motion_bpm` are not valid without
         *       `motion_part`.
         *     - **Video:** the `bgm` block (`prompt` or `file`, `volume`, `fade_seconds`,
         *       `ducking`, `seed`): background music under the voice-over.
         *     - **Music** (`output.mode: music`): `tracks` instead of `scenes`. Each
         *       track has `prompt`, `lyrics`, `instrumental`, `duration_seconds`,
         *       `bpm`, `keyscale`, `timesignature`, `vocal_language`, `vocals`, `seed`,
         *       `variants`, `use_lm`, `adapter`/`adapter_scale`, and to start from a
         *       song `task` (`cover`, `cover-nofsq`, `repaint`, `extract`) with
         *       `source`, `cover_strength`, `repaint_start`/`repaint_end` and `stem`, or
         *       `reference` (timbre reference for a new song).
         *       `defaults.music` holds the models, the synthesis parameters,
         *       `style_prefix`, the default adapter and the engine (`engine`:
         *       `cli` or `server`, with `keep_loaded`).
         *
         *     The names in `source`, `reference`, `bgm.file`, `image` and `init_image`
         *     are files in the project's `sources/` folder (see the sources
         *     endpoints).
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Project configuration. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            yaml?: string;
                            parsed?: {
                                [key: string]: unknown;
                            };
                            valid?: boolean;
                            warnings?: string[];
                            error?: string;
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        /**
         * Validates and saves the project's YAML
         * @description If it does not validate (422) the file on disk is left untouched. In music mode it also checks that the `models/music` models exist.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        yaml: string;
                    };
                };
            };
            responses: {
                /** @description Saved. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            saved?: boolean;
                            warnings?: string[];
                            /** @description Videos in `sources/` that the previous configuration used as a `clip` and this one no longer does: they are deleted so as not to leave stray clips (not while a run is active). */
                            removed_clips?: string[];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/cache": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * What the next run would do with the cache, per scene and phase
         * @description States `hit`, `run`, `always` and `n/a`; `cold` is true if there is no cache manifest. In music mode each entry is a track, with the phases `compose` (`n/a` if the track brings its own lyrics or has a task), `synth` and `export`.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Cache report. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            [key: string]: unknown;
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/sources": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Project sources (audio for remix, repaint, extract, reference and background music; scene images)
         * @description The files in `sources/`, sorted by name; `kind` is `audio`, `image`, `video` (a clip a scene can use as its own), `blend` (a Blender scene for `blender.file`), `scene` (a `.scene.json` description of a 3D scene), `font` (a `.ttf` or `.otf` for a 3D text) or `model` (a `.glb` that a 3D scene can place with an object of type `model`). A video carries `used_by`, the scenes that use it (empty if nobody uses it, in which case it can be deleted). A model carries `clips` (the animations the file has), `triangles` and `needs` (the names of the pictures of the sources the file refers to, such as the shared texture of a pack, which are uploaded as ordinary pictures); an upload of a `.glb` that is not a usable binary glTF is a `400`. They are played through the artifacts endpoint (`sources/<name>`).
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description List of sources. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            sources?: {
                                name?: string;
                                /** @enum {string} */
                                kind?: "audio" | "image" | "video" | "blend" | "scene" | "font" | "model";
                                /** @description Videos only: ids of the scenes that use it as a `clip`. */
                                used_by?: string[];
                                /** @description Models only: the names of the animations the file has (possibly none). */
                                clips?: string[];
                                /** @description Models only: the number of triangles of its meshes. */
                                triangles?: number;
                                /** @description Models only: the names of the pictures of the sources the file refers to (possibly none); a scene that places the model is refused while one is missing. */
                                needs?: string[];
                                size?: number;
                                /** Format: date-time */
                                modified?: string;
                            }[];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        /**
         * Copies an already exported song as a source
         * @description Copies an `.mp3` or `.wav` from `out/` to `sources/`; the original is not touched. It never replaces an existing source.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description Path under out/, for example out/songs/ballad.mp3. */
                        from: string;
                        /** @description Name of the source (by default, the file's own). */
                        name?: string;
                    };
                };
            };
            responses: {
                /** @description Copied. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            name?: string;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/peaks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Waveform peaks of a project audio
         * @description To draw the waveform and offer «Recortar silencios» (Trim silences). Reads an `.mp3` or `.wav` from `sources/` (`sources/<name>`) or from `out/` (`out/<project>/<name>`) and returns the duration, `peaks` (the maximum level, 0 to 1, of `buckets` equal slices of the file) and `active`, the first and last instant with sound (above -45 dBFS in 0.1 s windows), or `null` if everything is silence. `buckets` is 800 by default and at most 4000. With `bpm` (20 to 400) it also looks for the beat in the first 30 s and answers `beat_offset`: the second of its first hit (less than one beat), or `null` without `bpm` or if there is no clear beat. Another path, a name that is not audio or a link that leaves the project answer 400; a nonexistent file, 404; an unreadable one, 422; without ffmpeg, 503.
         */
        get: {
            parameters: {
                query: {
                    /** @description Path relative to the project, for example sources/base.mp3. */
                    file: string;
                    buckets?: number;
                    /** @description Tempo of the song, used to find where its beat falls. */
                    bpm?: number;
                };
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Peaks and the stretch with sound. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** @description Seconds. */
                            duration?: number;
                            buckets?: number;
                            peaks?: number[];
                            active?: {
                                start?: number;
                                end?: number;
                            } | null;
                            /** @description Second of the first hit (less than one beat); only with bpm and a clear beat. */
                            beat_offset?: number | null;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
                /** @description ffmpeg is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/transcribe": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Lyrics of a project audio or video (Whisper)
         * @description Reads with `whisper-cli`, on this machine and on the CPU, an `.mp3`, a `.wav` or a preserved video from `sources/` and returns the language, the segments with their times and the text. Without `language` the language is detected first on up to three 30-second windows of the audio that have sound (the loudest stretches, 30 s apart at least, never silence; a file under 30 s is read whole), the language with the highest summed probability wins and the whole file is read in it (`language_detected: true`, `language_confidence` the mean probability of the winner, `language_candidates` each language with its share when the windows disagree); a file the detection cannot read (silent, not a 16 kHz mono WAV) falls back to Whisper detecting it once at the start. With `language` no detection runs and the two extra fields are absent. The word timing of a music-motion piece (`transcribe` of a piece, own songs and own videos) detects the language the same way when none is given, and its notes say so when the detection is not sure. It does not carry the previous text from one window to the next, and empty segments or ones containing only musical notes are discarded, as are repetitions of more than 3 identical consecutive lines (`dropped` says how many). A wordless audio answers 200 with an empty `text`. It is a transcription to be reviewed: sung voice is transcribed worse than spoken voice, especially with instruments. Another source or a language that is not an ISO code answer 400; a nonexistent source, 404; while a run is queued or active, 409; an unreadable audio, 422; without `whisper-cli`, without a model, without ffmpeg or without memory, 503; if it takes more than 10 minutes, 504.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description Name of an audio or video in `sources/`. */
                        source: string;
                        /** @description ISO 639-1 code (es, en…). Without it, it is detected. */
                        language?: string;
                    };
                };
            };
            responses: {
                /** @description The transcription. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            language?: string;
                            language_detected?: boolean;
                            /** @description Only when the language was detected: the mean probability of the winning language over the windows that chose it. Under 0.6 it is not sure. */
                            language_confidence?: number;
                            /** @description Only when the windows disagreed: every language detected with its share of the summed probability, most likely first. */
                            language_candidates?: {
                                language?: string;
                                share?: number;
                            }[];
                            /** @description The segments joined with line breaks. */
                            text?: string;
                            segments?: {
                                /** @description Seconds. */
                                start?: number;
                                end?: number;
                                text?: string;
                            }[];
                            dropped?: number;
                            model?: string;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description whisper-cli, its model, ffmpeg or memory is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Took more than 10 minutes. */
                504: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/measure": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Tempo and key of a project audio or video
         * @description Estimates the tempo (`bpm`, 60 to 200, with half and double in `bpm_alternatives` when they fall in that range) and the key (`keyscale`, as music tracks write it: `D minor`) of an `.mp3`, a `.wav` or a preserved video from `sources/`, with its confidence (0 to 1). The server computes it itself, with no models or GPU, so it does not wait for runs. They are **estimates**: the tempo is usually right or comes out at half or double, and the key may come out as its relative. Without a clear beat `bpm` is `null`; without a clear key, `keyscale`. It does not measure the time signature. Another source answers 400; a nonexistent one, 404; an unreadable audio, 422; more than 20 minutes, 422; without ffmpeg, 503.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description Name of an audio or video in `sources/`. */
                        source: string;
                    };
                };
            };
            responses: {
                /** @description The measurements. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** @description Seconds. */
                            duration?: number;
                            bpm?: number | null;
                            bpm_alternatives?: number[];
                            bpm_confidence?: number;
                            keyscale?: string | null;
                            key_confidence?: number;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
                /** @description ffmpeg is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/recognize": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Listen to the sound of a project audio or video with LAION-CLAP
         * @description Sends the first 30 seconds of an `.mp3`, a `.wav` or a preserved video from `sources/` to the LAION-CLAP service, which scores the sound against the genre, mood and instrument labels of the music vocabulary, and returns the best of each group (`genre`, `mood`, `instrument`, with their score, which is a similarity and not a probability) and `tags`, all together in the order in which they are written. It does not start the service: it must be running (Environment screen); otherwise, 503 with the reason in `error.reason` (`not_running`, `no_service`, `no_weights`...). `method` is `clap` or `muq` (MuQ-MuLan, with the `diffrhythm2 classify` executable and on CPU; 503 with `no_service` or `no_weights` if the executable or the converted weights are missing); the lyrics have their own call (`/transcribe`) and `whisper` here is 400. It is experimental: in our tests CLAP separated genres poorly, so it is a hint for the assistant and not a verdict.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description Name of an audio or video in `sources/`. */
                        source: string;
                        /** @enum {string} */
                        method: "clap" | "muq";
                    };
                };
            };
            responses: {
                /** @description What was heard. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            method?: string;
                            genre?: components["schemas"]["SoundTag"][];
                            mood?: components["schemas"]["SoundTag"][];
                            instrument?: components["schemas"]["SoundTag"][];
                            tags?: string[];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
                /** @description The CLAP service failed. */
                502: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description CLAP is not running or ffmpeg is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music/recognizers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Which methods exist to recognize a song
         * @description Whisper (the lyrics, always available), LAION-CLAP (the sound: available if its service is running; otherwise `reason` and `detail` say why) and MuQ-MuLan (available if the `diffrhythm2` executable is built at `bin/services/diffrhythm2` and the audio weights are converted; otherwise `no_service` or `no_weights`). It starts nothing.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The methods. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            recognizers?: {
                                /** @enum {string} */
                                id?: "whisper" | "clap" | "muq";
                                available?: boolean;
                                reason?: string;
                                detail?: string;
                            }[];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/loudness": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Loudness of a project audio
         * @description Measures the integrated loudness (EBU R128, in LUFS) of an `.mp3` or `.wav` from `sources/` (`sources/<name>`) or from `out/` (`out/<project>/<name>`). Reads the whole file. The music studio uses it to roughly compute what normalizing a mix would do in the preview. A silent audio answers `lufs: null`. Another path or a name that is not audio answer 400; a nonexistent file, 404; an unreadable one, 422; without ffmpeg, 503.
         */
        get: {
            parameters: {
                query: {
                    /** @description Path relative to the project, for example out/demo/ballad.mp3. */
                    file: string;
                };
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Loudness of the audio. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** @description Integrated LUFS; null if the audio is silence. */
                            lufs?: number | null;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
                /** @description ffmpeg is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/library": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * All the songs of all the music projects, with their stars and playlists
         * @description The songs of the database, most recent first, plus what the user adds to them (the stars and the playlists). A song is written to the database when a run of its project ends, so this reads no folder and runs no ffmpeg; `POST /api/library/rescan` reads the projects again for audio put or removed by hand. A song's key is `project/track/seed`, like the favorites'. The songs also come in pages, with search and filters, from `GET /api/library/songs`.
         */
        get: {
            parameters: {
                query?: {
                    /** @description `include` also lists the generation API projects (`api-gen-`, `api-edit-`, `api-vid-`, `api-m3d-`) as ordinary projects, with their `client` and `kind`; `all` lists those and the animations of the music mode (`api-mm-`, `kind: music_motion`; `project_kind` in the clips) too. Without it neither is listed. `include` answers exactly what it always did and never lists an animation. Any other value is a 400 that names `include` and `all`. An animation has a project from its first render, so it is listed by the project-based listings from then on; `GET /api/clients` counts every animation. */
                    managed?: components["parameters"]["ManagedInclude"];
                    /** @description Comma-separated list of clients (client names, `embedded` or `unknown`): only the items of those clients appear. A name that is not valid is a 400. */
                    client?: components["parameters"]["ClientFilter"];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Songs, stars and playlists. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            songs?: {
                                /** @example songs/ballad/7 */
                                key?: string;
                                project?: string;
                                track_id?: string;
                                variant?: number;
                                seed?: number;
                                title?: string;
                                caption?: string;
                                lyrics?: string;
                                instrumental?: boolean;
                                bpm?: number;
                                keyscale?: string;
                                vocal_language?: string;
                                audio_seconds?: number;
                                /** @description The length of the audio as the song map reads it (the decoded samples), to the millisecond: what a script has to cover. Absent when it cannot be measured (for example without ffmpeg). `audio_seconds` is the rounded one the manifest records. */
                                duration?: number;
                                /** @description Path of the audio inside the project (requested through `/api/projects/{id}/artifacts/...`). */
                                file?: string;
                                cover?: string;
                                /** @description Marked as a favorite in its project. */
                                favorite?: boolean;
                                generated_at?: string;
                                /** @description Who made the song's project (`embedded` if it does not say). */
                                client?: string;
                            }[];
                            ratings?: {
                                [key: string]: number;
                            };
                            playlists?: components["schemas"]["LibraryPlaylist"][];
                        };
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/library/meta": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Saves the stars and the playlists
         * @description Replaces the stars and the playlists, as one change that is applied completely or not at all (stars 1 to 5, a song with no stars does not appear; up to 200 playlists of up to 2000 songs). They are kept in the database. A star or a place in a playlist for a key that is not a song of the library is left out, and the answer says what was kept. The stars and playlists kept in `projects/.library.json` are imported when the server starts. One song or one playlist can be changed on its own with the routes below.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        ratings?: {
                            [key: string]: number;
                        };
                        playlists?: components["schemas"]["LibraryPlaylist"][];
                    };
                };
            };
            responses: {
                /** @description What was saved. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                422: components["responses"]["Unprocessable"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/library/songs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The songs of the library in pages, with search and filters
         * @description A query on the database. Each song is the item `GET /api/library` shows, with `rating` (its stars, absent when it has none). With none of `limit`, `offset`, `sort` and `q` it answers every song, newest first.
         */
        get: {
            parameters: {
                query?: {
                    /** @description `include` also lists the generation API projects (`api-gen-`, `api-edit-`, `api-vid-`, `api-m3d-`) as ordinary projects, with their `client` and `kind`; `all` lists those and the animations of the music mode (`api-mm-`, `kind: music_motion`; `project_kind` in the clips) too. Without it neither is listed. `include` answers exactly what it always did and never lists an animation. Any other value is a 400 that names `include` and `all`. An animation has a project from its first render, so it is listed by the project-based listings from then on; `GET /api/clients` counts every animation. */
                    managed?: components["parameters"]["ManagedInclude"];
                    /** @description Comma-separated list of clients (client names, `embedded` or `unknown`): only the items of those clients appear. A name that is not valid is a 400. */
                    client?: components["parameters"]["ClientFilter"];
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description `created_at` (the default, newest first), `title`, `rating` or `duration`; a `-` before it reverses the order. With `playlist` and no `sort` the songs come in the order of the playlist. */
                    sort?: string;
                    /** @description A text searched, without regard to case, in the title, the caption and the lyrics. */
                    q?: string;
                    /** @description Only the songs of this project. */
                    project?: string;
                    /** @description Only the songs with at least this many stars (1 to 5). */
                    min_rating?: number;
                    /** @description `true` keeps only the favourites of their projects. */
                    favorite?: "true";
                    /** @description Only the songs of this playlist (`404` if there is none). */
                    playlist?: string;
                    /** @description `track`: the page counts tracks, not songs. Each item is `{project, track_id, title, versions}` with every version of the track that matches the filters (in the order the songs have), `limit` and `offset` take tracks and `X-Total-Count` is how many tracks match; the tracks come newest first (their newest version) unless `sort` says another order, applied to the best version of each (the highest rating, the longest, the first title). A track with no version that matches is not in the answer. Any other value: `400`. */
                    group?: "track";
                    /** @description Only the songs this generator made (the `generator` each song carries); `400` for another value. It combines with the rest of the filters and the `X-Total-Count` counts only what it keeps. */
                    generator?: "ace-step" | "heartmula" | "diffrhythm2";
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The songs. With a page parameter the headers `X-Total-Count` and `Link` say how many there are and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LibrarySong"][] | components["schemas"]["LibraryTrack"][];
                    };
                };
                400: components["responses"]["BadRequest"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/library/songs/{key}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One song of the library */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description The key of a song, `project/track/seed`, with its slashes sent as `%2F`. */
                    key: components["parameters"]["LibrarySongKey"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The song. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LibrarySong"];
                    };
                };
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/library/songs/{key}/rating": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Sets the stars of one song
         * @description Changes the stars of this song and no other. `0` removes them.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description The key of a song, `project/track/seed`, with its slashes sent as `%2F`. */
                    key: components["parameters"]["LibrarySongKey"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        stars: number;
                    };
                };
            };
            responses: {
                /** @description The song with its new stars. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LibrarySong"];
                    };
                };
                400: components["responses"]["BadRequest"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/library/rescan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reads again what every project exports
         * @description For audio put or removed by hand, or a run made without the server. A song that is gone from the folder leaves the library with its stars and its place in the playlists. It may take a while on a library with songs that were never measured (it decodes each new audio once).
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description How many songs the rescan changed. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            added?: number;
                            updated?: number;
                            removed?: number;
                        };
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/library/playlists": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The playlists */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The playlists in order, with how many songs each holds. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            id?: string;
                            name?: string;
                            songs?: number;
                        }[];
                    };
                };
            };
        };
        put?: never;
        /**
         * Makes a playlist
         * @description The id is made from the name when it is not sent (`Night drive` gives `night-drive`). Up to 200 playlists, a name of up to 80 characters, up to 2000 songs; each song key must be a song of the library.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @example night-drive */
                        id?: string;
                        name: string;
                        songs?: string[];
                    };
                };
            };
            responses: {
                /** @description The playlist. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LibraryPlaylist"];
                    };
                };
                400: components["responses"]["BadRequest"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/library/playlists/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One playlist with its songs in order */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description The id of a playlist. */
                    id: components["parameters"]["LibraryPlaylistId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The playlist. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LibraryPlaylist"];
                    };
                };
                404: components["responses"]["NotFound"];
            };
        };
        /** Replaces the name and the songs of a playlist */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description The id of a playlist. */
                    id: components["parameters"]["LibraryPlaylistId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        name: string;
                        songs?: string[];
                    };
                };
            };
            responses: {
                /** @description The playlist as it is now. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LibraryPlaylist"];
                    };
                };
                400: components["responses"]["BadRequest"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
            };
        };
        post?: never;
        /** Deletes a playlist */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description The id of a playlist. */
                    id: components["parameters"]["LibraryPlaylistId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                404: components["responses"]["NotFound"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/storage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Size of each project and free disk space
         * @description Adds up the files of each project without following symbolic links except those that lead to the media folder (a project's `models` and `voices` are links to installation-wide folders and are not counted) and gives the free and total space of the disk where the projects are. With a media folder (`--media-dir`) it adds `media`: its absolute path, each project's folder and the free and total space of its disk, read on every request; a client that writes there knows how much is left. Without a media folder there is no `media`. With a models folder (`--models-dir`) it adds `models`: its path, whether it is available and the free and total space of its disk, also read on every request. `disk` is always the disk's, never a sum of the listed projects: asking for `managed=include` does not change it or count anything twice.
         */
        get: {
            parameters: {
                query?: {
                    /** @description `include` also lists the generation API projects (`api-gen-`, `api-edit-`, `api-vid-`, `api-m3d-`) as ordinary projects, with their `client` and `kind`; `all` lists those and the animations of the music mode (`api-mm-`, `kind: music_motion`; `project_kind` in the clips) too. Without it neither is listed. `include` answers exactly what it always did and never lists an animation. Any other value is a 400 that names `include` and `all`. An animation has a project from its first render, so it is listed by the project-based listings from then on; `GET /api/clients` counts every animation. */
                    managed?: components["parameters"]["ManagedInclude"];
                    /** @description Comma-separated list of clients (client names, `embedded` or `unknown`): only the items of those clients appear. A name that is not valid is a 400. */
                    client?: components["parameters"]["ClientFilter"];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Sizes. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            projects?: {
                                id?: string;
                                total_bytes?: number;
                                /** @description Who made the project (as in `GET /api/projects`). */
                                client?: string;
                                /**
                                 * @description Only on a generation API project (with `managed=include`) or an animation of the music mode (`music_motion`, with `managed=all`).
                                 * @enum {string}
                                 */
                                kind?: "generation" | "image_edit" | "video_edit" | "model_generation" | "music_motion";
                            }[];
                            disk?: {
                                free_bytes?: number;
                                total_bytes?: number;
                                /** @description Below this the space is low: 20 GB, or `VERITMO_MIN_FREE_GB` (0 disables the warning). */
                                warn_below_bytes?: number;
                                /** @description Less than `warn_below_bytes` is left. It is a warning: it never prevents launching a run. */
                                low?: boolean;
                            };
                            /** @description Only if the server has a media folder. Projects live there (`<dir>/<id>/` with `config/`, `out/` and `tmp/`) and `projects/<id>/` holds links. */
                            media?: {
                                /** @description Absolute path of the media folder, as the server sees it. */
                                dir?: string;
                                disk?: components["schemas"]["DiskReport"];
                                projects?: {
                                    id?: string;
                                    /** @description The project's folder inside the media folder. */
                                    folder?: string;
                                }[];
                            };
                            models?: components["schemas"]["ModelsDirectory"];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/storage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * What takes up a project's space, part by part
         * @description The parts: `cache` (`tmp/` without its leftovers), `leftovers` (files in `tmp/` of scenes that no longer exist), `clips` and `animations` (`out/clips/`), `final` (the rest of `out/`: the video, the manifests and the exports), `sources`, `reviews` (`.reviews/`) and `backups` (`scenes.yaml.*`). Each with its bytes and its file count; `cleanable` says whether it can be cleaned (not `final` or `sources`).
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Breakdown. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            total_bytes?: number;
                            parts?: {
                                /** @enum {string} */
                                id?: "cache" | "leftovers" | "clips" | "animations" | "final" | "sources" | "reviews" | "backups";
                                bytes?: number;
                                files?: number;
                                cleanable?: boolean;
                            }[];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/storage/clean": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cleans parts of a project
         * @description Deletes the files of the requested parts (`cache`, `leftovers`, `clips`, `animations`, `reviews`, `backups`) and answers how many bytes it freed. `final` and `sources` are not cleaned this way (400). With a queued or running run it answers 409. Emptying `cache` forces the scenes to be redone on the next run.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        parts: string[];
                    };
                };
            };
            responses: {
                /** @description Cleaned. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            freed_bytes?: number;
                            /** @description Bytes freed per part. */
                            cleaned?: {
                                [key: string]: number;
                            };
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/cache/clean": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Empties the cache of a project
         * @description The same as `veritmo cache clean --project`. The cache (`cache/` and `tmp/` of the project) lives between runs and no run deletes it, so this is how its space is given back. Without `unused` every file of it goes (the next run makes the scenes again); with `unused` only the artifacts of scenes that the project's current definition no longer has (what it still uses, the manifest, the store by hash and the soundtracks stay). It never touches `out/`, `sources/` or the definition. `409` while the project has a run active or queued.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        /** @description Only what the current definition no longer uses. */
                        unused?: boolean;
                    };
                };
            };
            responses: {
                /** @description Cleaned. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            id: string;
                            /** @description Files removed. */
                            files: number;
                            /** Format: int64 */
                            freed_bytes: number;
                            /**
                             * Format: int64
                             * @description What the cache still takes.
                             */
                            cache_bytes: number;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/cache/clean": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Empties the cache of every project
         * @description The same as `veritmo cache clean --all`, for the projects this server shows. `all` must be `true`: a request without it is a `400`, so no cache is ever emptied by an empty request. `unused` is as in `POST /api/projects/{id}/cache/clean`. A project with a run active or queued is left alone and named in `skipped`. Never touches `out/`, `sources/` or a definition.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description Must be true. */
                        all: boolean;
                        /** @description Only what each project's current definition no longer uses. */
                        unused?: boolean;
                    };
                };
            };
            responses: {
                /** @description Cleaned. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            files: number;
                            /** Format: int64 */
                            freed_bytes: number;
                            /** @description The projects that had something to remove. */
                            projects: {
                                id: string;
                                files: number;
                                /** Format: int64 */
                                freed_bytes: number;
                            }[];
                            skipped: {
                                id: string;
                                reason: string;
                            }[];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/clients": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The client labels in use, with their counts and colours
         * @description The `client` labels that at least one item the server shows has (`embedded` and `unknown` too, when an item has them), each with how many items of each kind carry it (`projects`, `animations`, `generations`, `image_edits`, `video_edits`, `model_generations`), the most recent use (`last_used`: the latest creation or update among them) and its `color`. Newest use first. Only what the content mode lets this server show is counted: a label that only items for adults have is not listed on a censored server. It is a visual aid for a dashboard to draw filter chips with one call; it changes nothing. A label can be given to anything with `client` at creation, and changed afterwards with the `PATCH` of the project, the animation, the generation, the edit or the model generation.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The labels, newest use first (empty when the server has no items). */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ClientLabel"][];
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/clients/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Sets or removes the colour of a client label
         * @description `{color: "#rrggbb"}` keeps the colour of the label with the server's settings, so every dashboard shows the same one; `{color: null}` removes it and the default colour applies again. The default is worked out from the name: the hue is the first four bytes of the SHA-256 of the name taken as a big-endian number, modulo 360, with a saturation of 55 % and a lightness of 50 %, written `#rrggbb`. A label with no items may have a colour. It is purely visual: it changes nothing a label may do. `400` for a name that is not `embedded`, `unknown` or `^[a-z0-9-]{1,32}$`, for a colour that is not `#rrggbb` and for a body without `color`.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description `#rrggbb`, or null for the default colour. */
                        color: string | null;
                    };
                };
            };
            responses: {
                /** @description The label and the colour it has now. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            name: string;
                            color: string;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/clips": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Clips the projects have kept
         * @description Each run keeps each scene's finished clip at the project's `out/clips/<scene>.mp4` and, for generated scenes, its complete animation (forward and back) at `out/clips/<scene>.anim.mp4`. This lists those of all projects (except `exclude`), to choose one as a scene's own clip with `POST /api/projects/{id}/sources/clip`.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Project that is not listed (the current one). */
                    exclude?: string;
                    /** @description Lists only the clips of this project (a video project's gallery). */
                    project?: string;
                    /** @description `include` also lists the generation API projects (`api-gen-`, `api-edit-`, `api-vid-`, `api-m3d-`) as ordinary projects, with their `client` and `kind`; `all` lists those and the animations of the music mode (`api-mm-`, `kind: music_motion`; `project_kind` in the clips) too. Without it neither is listed. `include` answers exactly what it always did and never lists an animation. Any other value is a 400 that names `include` and `all`. An animation has a project from its first render, so it is listed by the project-based listings from then on; `GET /api/clients` counts every animation. */
                    managed?: components["parameters"]["ManagedInclude"];
                    /** @description Comma-separated list of clients (client names, `embedded` or `unknown`): only the items of those clients appear. A name that is not valid is a 400. */
                    client?: components["parameters"]["ClientFilter"];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Kept clips. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            clips?: {
                                project?: string;
                                scene?: string;
                                /**
                                 * @description `clip`: the scene's finished clip; `animation`: its complete animation.
                                 * @enum {string}
                                 */
                                kind?: "clip" | "animation";
                                size?: number;
                                /** Format: date-time */
                                modified?: string;
                                /** @description Who made the clip's project (as in `GET /api/projects`). */
                                client?: string;
                                /**
                                 * @description Only if the project belongs to the generation API (with `managed=include`) or is an animation of the music mode (`music_motion`, with `managed=all`).
                                 * @enum {string}
                                 */
                                project_kind?: "generation" | "image_edit" | "video_edit" | "model_generation" | "music_motion";
                            }[];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/sources/clip": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Copies another project's kept clip as a source
         * @description Copies `out/clips/<scene>.mp4` from `from_project` to this project's `sources/` (it never replaces a file; without `name` it uses `<project>-<scene>.mp4`, with a number if it already exists). It is a copy, so the scene does not depend on the other project, and deleting it or deleting its runs with their files does not affect it. 404 if the project or its clip do not exist.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        from_project: string;
                        scene: string;
                        /**
                         * @description Which one is copied (`clip` by default). The animation is copied by default as `<project>-<scene>-anim.mp4`.
                         * @enum {string}
                         */
                        kind?: "clip" | "animation";
                        /** @description Name of the copy, ending in .mp4, .mov, .webm or .mkv. */
                        name?: string;
                    };
                };
            };
            responses: {
                /** @description Copied. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            name?: string;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/sources/from-url": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Adds the audio of a YouTube video as a source
         * @description Downloads with `yt-dlp` only the audio of ONE YouTube video (`https` on `youtube.com`, `www.`, `m.`, `music.` or `youtu.be`; never playlists) and saves it as `sources/<name>.mp3`. No account or cookies. At most 20 minutes of video, 256 MB and 5 minutes of waiting; closing the request cancels the download and leaves no files. The default name comes from the title (letters, digits, `.`, `_` and `-`, with a numeric suffix if it already exists). An address that is not YouTube answers 400; an existing name, 409; a video that requires signing in, is too long or unavailable, 422; without `yt-dlp` (`bash scripts/get-ytdlp.sh`) or without ffmpeg, 503; if it takes more than 5 minutes, 504.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description https address of a YouTube video. */
                        url: string;
                        /** @description Name of the source, ending in .mp3 (by default, the video's title). */
                        name?: string;
                    };
                };
            };
            responses: {
                /** @description Added. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            name?: string;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description yt-dlp or ffmpeg is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description The download exceeded 5 minutes and was stopped. */
                504: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/songs/own": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Adds a song the person already has to a music project, with the rights confirmed
         * @description Adds a track `own_song` to the project's `scenes.yaml` and starts a run of only that track, which copies the MP3 or WAV of `sources/` as it is (never re-encoded, evened in loudness, tagged or given a cover) and writes its entry in the manifest with `origin: own`: no music engine or model is needed. The song is then `{track_id}/0` for every route that takes a song of a project (chop, direction, cast, prompts, the videoclip, lip sync). `rights_confirmed` must be the JSON value `true`: the person says that the song and its lyrics are theirs or that they may use them; the server never confirms it for anyone, and it is kept on the track with the date and the `client`. Without it `400` with `reason: rights_confirmation_required` and nothing is written. `422` for a project that is not a music one, a `source` that is missing, is not in the project's sources or is not an MP3 or WAV (FLAC, M4A, OGG and Opus are named: convert them first), or a `track_id` that is not valid or leaves the definition invalid; `409` for a project with an active or queued run or a `track_id` already in use. Without `track_id` it is derived from the title (or the file name) and made unique. The lyrics can be the ones got from `POST /api/projects/{id}/transcribe` on the same source; without lyrics and not instrumental the lines come from what is heard.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description Name of an .mp3 or .wav already uploaded to the project's sources. */
                        source: string;
                        /** @description Title of the song (200 characters at most); the id and the tags come from it. */
                        title?: string;
                        /** @description The lyrics, pasted or transcribed. */
                        lyrics?: string;
                        instrumental?: boolean;
                        /** @description Language of the voice (es, en...). */
                        vocal_language?: string;
                        /** @description Id of the new track (letters, digits, '.', '_' or '-'). */
                        track_id?: string;
                        /** @description Must be true. */
                        rights_confirmed: boolean;
                        /** @description The label of the client that sends it (64 characters at most). */
                        client?: string;
                    };
                };
            };
            responses: {
                /** @description Added; the run copies the song. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            track_id?: string;
                            /** @description Always 0. */
                            variant?: number;
                            run_id?: string;
                        };
                    };
                };
                /** @description `rights_confirmed` is not `true` (`reason: rights_confirmation_required`) or the body is not valid. */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/songs/own-video": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Makes a lyric video out of a video the person already has, in one request
         * @description Does in one request what took five steps: it takes the first audio stream of a video kept in the project's sources (`PUT .../sources/{name}?as=clip`) and decodes it, losslessly and at its own sample rate and channels, to a WAV source (`<clip>.wav`; a name that is taken gets a number, an existing file is never overwritten); it adds that WAV as an own-song track linked to the video (`own_song`, `own_video`, `rights_confirmed` with its date and client) and runs only that track; it makes a music-motion piece from that song, at the size and frame rate of the video (portrait included, even sides, at most 1920 on the long side, the frame rate the nearest of 24, 30 and 60), with the verse in the style asked for; it keeps the video in the piece (a video with a variable frame rate is written again at a constant one with its sound untouched) and gives it a script whose track is the video as one **locked** item from second 0 at speed 1 (see `MusicVideoItem.locked`), with the pieces of the fixed rule over it (only parts that leave the video visible). The person then reviews the words, edits the design and renders with `POST /api/music-motion/pieces/{id}/render`, whose video has the original sound of the person's video (its audio stream copied as it is when the MP4 takes its codec, else encoded once at 320k, and the run says so). With `transcribe` (default true) the words are heard before the answer (Whisper on the CPU: about a third of the song's length); with `transcribe: false` the answer is quick and the words are heard later with `POST /api/music-motion/pieces/{id}/transcribe`. `rights_confirmed` must be the JSON value `true` (about the video, its music and its lyrics): without it `400` with `reason: rights_confirmation_required` and nothing is written; the server never confirms it for anyone. `422` for a project that is not a music one, a `clip` that is not a video kept in the sources or has no audio stream, or a `verse_style` or `scrim` out of range; `409` for a busy project or a `track_id` in use. A refused request writes nothing; when a later step fails the WAV, the track, the files of its run and the piece are removed and the answer names the step that failed.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description Name of a video kept in the project's sources (.mp4, .mov, .webm or .mkv). */
                        clip: string;
                        /** @description Title of the song (200 characters at most); the track id comes from it. */
                        title?: string;
                        /** @description The lyrics, pasted. Without them the words are what is heard. */
                        lyrics?: string;
                        instrumental?: boolean;
                        /** @description Language of the voice (es, en...). */
                        vocal_language?: string;
                        /**
                         * @description How the verse is marked as it is sung (default karaoke).
                         * @enum {string}
                         */
                        verse_style?: "plain" | "highlight" | "karaoke";
                        /** @description The id of a music-motion style (`GET /api/music-motion/presets`): the design and the parts of the piece start as the style's. */
                        preset?: string;
                        /** @description How much of the design's background colour is laid over the video so the verse reads (default 0.15: a light veil, the picture is the person's own). */
                        scrim?: number;
                        /** @description Hear when each word is sung before answering (default true). */
                        transcribe?: boolean;
                        /** @description Id of the new track (letters, digits, '.', '_' or '-'); from the title when absent. */
                        track_id?: string;
                        /** @description Must be true. */
                        rights_confirmed: boolean;
                        /** @description The label of the client that sends it (64 characters at most). */
                        client?: string;
                    };
                };
            };
            responses: {
                /** @description The song is kept and the piece is made over the video. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            track_id?: string;
                            /** @description The music-motion piece: edit its words and design and render it with the routes of `/api/music-motion/pieces/{id}`. */
                            piece_id?: string;
                            /** @description The run that kept the song. */
                            run_id?: string;
                            /** @description Why the words were not heard when they were asked for. */
                            words_note?: string;
                        };
                    };
                };
                /** @description `rights_confirmed` is not `true` (`reason: rights_confirmation_required`) or the body is not valid. */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description ffmpeg or ffprobe is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/songs/{track}/{variant}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Deletes an exported song from a music project
         * @description Deletes that variant's audio (`variant` starts at 0), its cover if no other song uses it, and its entry in `manifest.json`. It does not touch the track definition or the mixes already rendered. With an active or queued run of the project it answers 409; a project that is not a music one, 422.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/songs/{track}/{variant}/chop": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cuts a song into pieces written as black MP4s with their audio
         * @description Cuts the song (`variant` starts at 0) into logical pieces and writes, in `out/chop/<track>_v<N>/` of the project, for each one an `NNN.mp4` with a black picture and the piece's audio (`NNN.mov` with uncompressed audio when `audio` is `pcm`), an `NNN.wav` (lossless), a `preview.mov` (all the pieces joined, with the song's own audio under the pictures: it has no click at the joins) and a `pieces.json`; the files are served at `/api/projects/{id}/artifacts/{folder}/{file}`. The pieces last between `min_seconds` and `max_seconds` (4 and 8 by default) and start where a line is sung, at a pause inside a line longer than a piece, on a bar where nothing is sung or at a clear change of loudness, on the nearest beat when that moves no word. The words come from the newest music-motion piece of the same song whose words were heard (`words_piece`); with none, the cuts follow the beats and the loudness and `manifest.cut.notes` says the words were not heard and which route hears them. The words are compared with what was heard: a line the music model skipped, sang in part or squeezed into less time than it can be sung in (`cut.not_heard`, `lines[].heard`: `yes`, `missing`, `doubtful` or `squeezed`) has guessed times, so no cut follows them (the cuts there follow the starts of the separated voice, then the bars and the beats, `cut` `onset`), the pieces that touch it are `doubtful` (karaoke off by default) and `cut.notes` says the two ways to fix it; `cut.voice_onsets` counts the cuts within `within_seconds` of a start of the voice (only when the voice was separated); `chance` is the share of the song within that distance of one, that is, the share of cuts that would be near one if they were placed at random: `near / cuts` means something only against it. The pieces share their boundary sample: the WAVs put one after another are the song's audio byte for byte and every MP4 has exactly the `frames` its piece says and lasts them (`manifest.checks`; AAC adds a few milliseconds of encoder delay at the start of each MP4, so playing the MP4s one after another may click at the joins). The files of an earlier chop of the song are replaced; nothing else is touched. It answers when the files are written. `422` if the project is not a music one, the song does not exist, ffmpeg is missing, or the limits, size or frame rate are not valid; `409` if the song is already being chopped.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        /** @description Shortest piece (4 by default). */
                        min_seconds?: number;
                        /** @description Longest piece (8 by default). */
                        max_seconds?: number;
                        /** @description The length the cuts aim at, between the two (their mean by default). */
                        target_seconds?: number;
                        /** @description Picture of the MP4s, WIDTHxHEIGHT, both even (1280x720 by default). */
                        size?: string;
                        /** @description Frame rate of the MP4s (25 by default). */
                        fps?: number;
                        /**
                         * @description The audio of the pieces: `aac` (the default) writes `NNN.mp4`; `pcm` writes `NNN.mov` with uncompressed 16-bit audio, for editing programs: pasted one after another they play the song to the sample with no click, in bigger files. Any other value is `422`.
                         * @enum {string}
                         */
                        audio?: "aac" | "pcm";
                        /**
                         * @description How the song is cut. `auto` (the default) cuts between `min_seconds` and `max_seconds`; `line` makes one piece per sung line (a line whose words were not sung as written has no cut of its own), `section` one per section of the song and `fixed` one every `every_seconds` on the nearest beat. The last three ignore the limits: the size of the pieces is the user's, and a cut closer than half a second to the one before is dropped. Any other value is `422`.
                         * @enum {string}
                         */
                        way?: "auto" | "line" | "section" | "fixed";
                        /** @description The length of a piece for `way: fixed` (1 to 600); required with it, `422` without. */
                        every_seconds?: number;
                        /**
                         * @description What to do with a silent end of the song (more than 1 s under -50 dBFS): `trim` (the default) leaves it out of the pieces and of the video, `outro` keeps it as the last piece, marked `outro` (several of up to `max_seconds` when it is longer). A silent start is reported in `cut.silence` and kept, so that the words keep their times.
                         * @enum {string}
                         */
                        tail?: "trim" | "outro";
                        /** @description Keep the cuts made by hand (`.../chop/edit`) and the lines corrected by hand (`.../chop/lines`) in the earlier chop of the song: the cuts go into the new cuts (the ones of the way closer than half a second to them go) and the corrections are put back over the lines. Without it the new way replaces them. */
                        keep_edits?: boolean;
                    };
                };
            };
            responses: {
                /** @description `{folder, words_piece?, manifest: {version, song, seconds, samples, rate, channels, size, fps, container: mp4|mov, audio_codec: aac|pcm_s16le, preview?, cut: {by: song_map|beats, way: auto|line|section|fixed, edited?, min_seconds, max_seconds, relaxed?, snapped, kinds?, not_heard?: [{line, text, heard: missing|doubtful|squeezed, start, end}], voice_onsets?: {cuts, near, within_seconds}, notes?, silence?: {head_seconds?, tail_seconds?, tail_from_sample?, trimmed?, song_samples, threshold_db}}, checks: {samples, wavs, mp4s, preview}, pieces: [{n, file, audio, start, end, seconds, frames, from_sample, to_sample, section?, cut, snapped?, doubtful?, outro?, lines: [{text, start, end, heard?}], words: [{text, start, end, line}]}]}}`. `from_sample`/`to_sample` are the cut in samples of the song: a piece is `[from_sample, to_sample)`. Every cut is on a frame boundary of `fps` (half a frame from where the cutting put it at most, and never after the start of the word it precedes), so `frames` is the number of video frames of the piece's MP4 and `seconds` is `frames / fps`; with a silent end left out (`cut.silence.trimmed`) the manifest's `seconds` and `samples` are those of the sound (`silence.song_samples` is the whole song); the last piece ends where the song does, its video has the frames that cover its audio and the audio of its MP4 is padded with silence to them (its WAV is not). */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        /**
         * Leaves a song as if it had never been chopped
         * @description Deletes the whole folder of the chop (`out/chop/<track>_v<N>/`): the pieces, the cuts and the lines corrected by hand, the treatment, the prompts of every piece and the cast with its approved pictures. Chopping again starts from nothing (without `keep_edits` there is nothing to keep, and no prompt carries over). The song itself (its audio, its lyrics, its variants), the music-motion pieces and the video projects already made from the cut are not touched: a project keeps what it copied. `404` when the song has not been chopped (so a second call says there is nothing left); `409` while the song is being chopped, while the director writes its treatment or prompts, or while the project has an active or queued run; `422` for a song or a variant that does not exist. Afterwards `GET .../chop/direction` is a `404`, as in a song that was never chopped.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The chop is gone. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/songs/{track}/{variant}/chop/edit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Changes the cuts of a chopped song by hand
         * @description Moves a cut, splits a piece at a time, joins two pieces or deletes a cut of the song's chop (`variant` starts at 0), and writes again only the pieces whose limits changed: the other pieces keep their files (renamed when their number changed), and the preview and `pieces.json` are made again. `op` is `move` (the cut that starts piece `piece`, the second or a later one, goes to `at` seconds), `split` (piece `piece` is cut in two at `at`, a time inside it), `join` (piece `piece` and the one after it become one) or `delete_cut` (the cut that starts piece `piece`, the second or a later one, is deleted: the same as joining it with the one before). A cut goes to the nearest word start or beat within half a second of `at` unless `no_snap` is true, and then onto a frame boundary, never after the start of the word it precedes; the piece that starts at it is `cut: hand` and `snapped` says whether it snapped. The pieces keep covering the song with no gap and no overlap, and the checks of the chop are made again. A later chop with another way replaces the cuts made by hand unless it asks `keep_edits`. `404` if the song has not been chopped, `409` if it is being chopped, `422` for an operation that cannot be done (no such piece, the last piece joined, the first cut moved or deleted, a time that is not inside the pieces it can go between, a cut that would leave a piece shorter than one frame), nothing written in that case.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @enum {string} */
                        op: "move" | "split" | "join" | "delete_cut";
                        /** @description The number of the piece, from 1. */
                        piece: number;
                        /** @description Seconds in the song of the new cut (`move` and `split`). */
                        at?: number;
                        /** @description Put the cut where `at` says, on a frame boundary, instead of at the nearest word start or beat. */
                        no_snap?: boolean;
                    };
                };
            };
            responses: {
                /** @description `{folder, wrote: [file], manifest}`: the manifest as the chop answers it (`cut.edited` is true) and the files this change wrote. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/songs/{track}/{variant}/chop/lines": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Corrects, deletes or adds the lines of a piece of a chopped song by hand
         * @description The person hears a piece (`NNN.wav`) and sees that a written line was never sung, was sung otherwise, or that a sung line is not in the lyrics. `op` is `edit` (the text of line `line` of piece `piece`, both from 1, becomes `text`), `delete` (line `line` is taken out of the piece) or `add` (a line `text` is put in the piece after line `after`, 0 to put it first). An edited line keeps its `start` and `end`, and its words (the text split at spaces) share them in proportion to their letters; an added line takes `start` and `end` (both or neither, inside the piece) or the gap between its neighbours (`422` when it is under 0.3 s: give the times). The text is up to 300 letters, its whitespace made single spaces. The corrected or added line is `edited: true` and `heard: yes`; the piece is `doubtful` only if another of its words still is, and `cut.not_heard` (and the note that lists it) loses the lines that were put right or deleted; `cut.lines_edited` is true. A deleted line leaves a gap: the cuts and the piece's length do not change, and a karaoke or subtitle simply skips it. The count of lines can change freely: nothing is spread again. The correction lives in the chop (`pieces.json`, and `lines.json` beside it, which has the corrections to put them back): a cut moved by hand (`chop/edit`) keeps it, a chop with `keep_edits` puts it back over the lines as heard (a deleted line stays deleted), and a chop without it starts from the lines as heard. `chop/project` (`lyrics: karaoke` or `subtitle`) draws the corrected text; a piece whose only doubtful lines were corrected is karaoke again, with a warning that the words of the corrected lines are lit at an even pace. The music-motion piece the words come from is not changed. Only `pieces.json` and `lines.json` are written (no ffmpeg). `404` if the song has not been chopped, `409` while it is being chopped, `422` for a piece or a line that does not exist, an empty or too long text, a wrong `op` or times outside the piece.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @enum {string} */
                        op: "edit" | "delete" | "add";
                        /** @description The number of the piece, from 1. */
                        piece: number;
                        /** @description The line of the piece, from 1 (`edit` and `delete`). */
                        line?: number;
                        /** @description The line of the piece the new one goes after; 0 puts it first (`add`). */
                        after?: number;
                        /** @description The text of the line (`edit` and `add`). */
                        text?: string;
                        /** @description Seconds in the song where the added line starts; with `end`. */
                        start?: number;
                        /** @description Seconds in the song where the added line ends; with `start`. */
                        end?: number;
                    };
                };
            };
            responses: {
                /** @description `{folder, wrote: [pieces.json, lines.json], manifest}`: the manifest as the chop answers it, with `lines: [{text, start, end, heard?, edited?}]` in the pieces and `edited?` in their words. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/songs/{track}/{variant}/chop/direction": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The treatment and the prompts written for the pieces of a chopped song
         * @description What the director wrote for the song's chop (`variant` starts at 0), kept in `direction.json` of the chop's folder: the treatment of the whole video and, for each piece (by its limits in samples), the image prompt, the video prompt, the camera, whether the singer is on camera and a note of continuity with the piece before. The same is in the `treatment` and `prompts` fields of `pieces.json` and, readable, in `prompts.md` next to the pieces; a new chop or a change of the cuts writes them again, and a piece whose limits did not change keeps its prompts. `404` if the song has not been chopped.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description `{folder, direction: {treatment: {logline, look, arc, cast: [{name, description, singer?}], sets?, by, approved, note?, provider?, model?}, pieces: [{from_sample, to_sample, image_prompt, video_prompt, camera, shot_size, set, energy, cast, singer_on_camera, continuity_note, by, note?, review?, provider?, model?}]}, written, pieces, review?, fallback?, review_pieces?, suggestion?, options?, default?}`: what is written and how many of the `pieces` of the chop have prompts. `image_prompt` ends with the style of the treatment, put there once by Veritmo. `review` lists the faults the checks found (shared tail, the same camera or shot size three times in a row, the same continuity note, the singer on camera without being in the piece, a cast member or a lens size never used, chorus and verse with the same energy) that the model did not put right when asked again; the treatment lists 3 to 8 `sets` (a place and a situation each, from the lyrics and the idea) and each piece is in one of them (`set`): over a song of 8 pieces or more no set holds more than 40 % and none is left out. Two pieces are the same picture when their own words (without the style, the cast and the common words) overlap by 70 %, or they do the same thing in the same set; the model is asked again once, told which pictures are taken, and, if it repeats, its own prompt is kept and marked in `review`. The fallback (`by: fallback`) is only for an answer that was refused, empty or unreadable: it names the cast member (the singer for a sung piece), the set and shot size the variety plan expects, and what the arc says of the section, in English, and never the lyrics or the music prompt of the song. The first piece opens the video. A piece is one continuous shot: Veritmo takes out of its video prompt the clauses that ask for cuts (`rapid cuts`, `jump cut`) and the ones that contradict the camera (`no camera shake` with a handheld drift, `static frame` with a zoom), and a video prompt that is another piece's with the subject changed is asked again like a repeated picture. `prompts.md` shows the set of each piece. `provider` and `model` say what wrote each piece. In the answer, `review` and `fallback` count those pieces and `review_pieces` are the numbers of the pieces that need another look (the faults of each are in its `review`; a piece the person wrote is never in it), and `only_review: true` in the request that writes the prompts (`POST …/chop/prompts`) writes again just those, leaving the rest and the person's own as they are (with `only_missing` too it also writes the pieces with no prompts; with nothing to write the model is not asked). The person can also choose: `pieces: [3, 5, 7]` writes exactly those pieces (again), even one with no faults or one they wrote themselves, and `only_missing` and `only_review` are not looked at; a number that is not a piece of the chop is a `422` before the model is asked. The previous pieces are told to the model as context, as in any batch. `suggestion` (when more than two pieces end in `review` or the fallback) says the model that wrote them is too small, and `options` lists what this server has to write them again with, so nobody has to know a model by heart: `[{provider, name, model, remote, consented?, size_bytes?, fits?}]`, the models installed in Ollama that are larger than the one that wrote the faulty pieces (up to four: the ones that fit the memory free now first, the largest first) and every provider saved in the settings that has a text model. `default` (with them) is the model a request that names none writes with, the one the assistant task is routed to now (an option carries `default: true` when it is that one); it is not in `options` when it is smaller than the one that wrote. To use one, send its `provider` and `model` as they are in the request that writes the prompts (`chop/prompts`, `chop/prompts/{n}/rewrite`); a `remote` option sends the song's words and the prompts to that address and is refused until the person agreed to it (`consented`), in the routing settings. With no option the suggestion says so and what to install or add. A GET made while the director writes also carries `working: {task, seconds, done, of, seconds_left?, where?, notice?, tokens_per_second?}` (`done` of `of` pieces written; `seconds_left` is estimated from the time the pieces done took, absent until the first batch is done) and the answers of the writing calls carry `placement` (the body of `GET /api/assist/placement`): where the model ran (`GPU`, `GPU and CPU`, `CPU`), its speed in tokens per second and, when it ran where it was not meant to, a `notice` with the button "reload on the GPUs" (`POST /api/assist/placement/reload`). */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/songs/{track}/{variant}/chop/treatment": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Saves and approves the treatment of the video
         * @description The person's treatment (`logline`, `look`, `arc`, `cast`, `approved`): it replaces the stored one, is marked `by: user` when its text changed from what was stored, and is approved when `approved` is true. A treatment needs a logline, a palette and an arc (`422` otherwise).
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        logline: string;
                        look: {
                            palette?: string;
                            lens?: string;
                            era?: string;
                            grain?: string;
                        };
                        arc: string;
                        /** @description The members of the cast. Their reference pictures are made apart (`.../chop/cast/{name}/reference`): a member sent back without `reference` keeps the picture it had, and a change in the cast takes the approval of its pictures (`cast_approved`) back. */
                        cast?: {
                            name?: string;
                            description?: string;
                            singer?: boolean;
                        }[];
                        approved?: boolean;
                    };
                };
            };
            responses: {
                /** @description `{folder, direction: {treatment: {logline, look, arc, cast: [{name, description, singer?, reference?, reference_source?, reference_model?, reference_prompt?}], cast_approved?, by, approved, note?, provider?, model?}, pieces: [{from_sample, to_sample, image_prompt, video_prompt, camera, shot_size, energy, cast, singer_on_camera, continuity_note, by, note?, review?, provider?, model?}]}, written, pieces, review?, fallback?, suggestion?}`: what is written and how many of the `pieces` of the chop have prompts. `image_prompt` ends with the style of the treatment, put there once by Veritmo. `review` lists the faults the checks found (shared tail, the same camera or shot size three times in a row, the same continuity note, the singer on camera without being in the piece, a cast member or a lens size never used, chorus and verse with the same energy) that the model did not put right when asked again; a piece with the same picture as another is asked again naming it and, if it repeats, written by the fallback (`by: fallback`, never with the music prompt of the song). `provider` and `model` say what wrote each piece. In the answer, `review` and `fallback` count those pieces and `suggestion` says to route the assistant task to a larger model. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        /**
         * The director writes the treatment of the video of a chopped song
         * @description One call to the model routed to the assistant task: what the video is about, its look (palette, lens, era, texture), the arc from verses to choruses and its recurring characters, from the title, the style, the lyrics and the person's own `idea`. A malformed or refused answer is asked again once; if it is no better the treatment is the fallback one (`by: fallback`, with the reason in `note`). It is saved NOT approved and replaces the treatment before; the pieces are written only from an approved one. `422` for a missing consent or provider, `409` if the prompts of the song are being written.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        /** @description The person's own idea for the video, in their words; the director follows it. */
                        idea?: string;
                        /** @description The provider that writes (empty: the one the assistant task is routed to). */
                        provider?: string;
                        /** @description The model (empty: the provider's default for the task). */
                        model?: string;
                    };
                };
            };
            responses: {
                /** @description `{folder, direction: {treatment: {logline, look, arc, cast: [{name, description, singer?}], by, approved, note?, provider?, model?}, pieces: [{from_sample, to_sample, image_prompt, video_prompt, camera, shot_size, energy, cast, singer_on_camera, continuity_note, by, note?, review?, provider?, model?}]}, written, pieces, review?, fallback?, suggestion?}`: what is written and how many of the `pieces` of the chop have prompts. `image_prompt` ends with the style of the treatment, put there once by Veritmo. `review` lists the faults the checks found (shared tail, the same camera or shot size three times in a row, the same continuity note, the singer on camera without being in the piece, a cast member or a lens size never used, chorus and verse with the same energy) that the model did not put right when asked again; a piece with the same picture as another is asked again naming it and, if it repeats, written by the fallback (`by: fallback`, never with the music prompt of the song). `provider` and `model` say what wrote each piece. In the answer, `review` and `fallback` count those pieces and `suggestion` says to route the assistant task to a larger model. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/songs/{track}/{variant}/chop/cast/{name}/reference": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Looks at the reference picture of a cast member */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The picture. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "image/png": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        /**
         * The person's own reference picture of a cast member
         * @description The picture as the body (png, jpeg or webp, up to 10 MB) instead of one drawn from the description. It takes the approval of the cast back.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                    name: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "image/png": string;
                    "image/jpeg": string;
                    "image/webp": string;
                };
            };
            responses: {
                /** @description The direction: the member now has `reference` and `reference_source: own`. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                /** @description The picture is bigger than 10 MB. */
                413: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                422: components["responses"]["Unprocessable"];
            };
        };
        /**
         * Draws the reference picture of a cast member
         * @description Draws a picture of the member (the person alone, in a neutral pose on a plain background, in the look of the treatment) from its description, or from `prompt` when the person says what they want, with the image model of this machine, or with `model`. A new seed each time, so asking again gives another picture (or send `seed`). It takes the approval of the cast back. `prompt` replaces the description for this draw (the look, the pose and the background are still added) and is kept in the member as `reference_prompt`: a later draw that sends no `prompt` starts from it, and an empty `prompt` forgets it. `model` is the `id` of an entry of `image_models` in `GET /api/generation/options` (every one has `text_to_image: true` today); the member says which one drew its picture in `reference_model` (the id of the one chosen for it when `model` is empty), and the person's own picture (`PUT`) has none. `404` when the cast has no such member, `409` without a treatment, `422` when `model` is not an image model, is not installed, has its licence unaccepted, does not fit this machine or needs `bin/sd-ideogram` (the reason is in the message; nothing is drawn and the member keeps its picture, its model and its text), `503` when no image model can draw it.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                    /** @description The name of the cast member. */
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        /** @description The seed of the picture (random when absent). It is the seed of the model that draws, so the same seed gives different pictures with different models. */
                        seed?: number;
                        /** @description What the picture should show, instead of the description of the member. Absent: the `reference_prompt` kept in the member, else the description; empty: forget the kept one and use the description. */
                        prompt?: string;
                        /** @description The `id` of an entry of `image_models` in `GET /api/generation/options`. Empty or absent: the best image model installed on this machine. */
                        model?: string;
                    };
                };
            };
            responses: {
                /** @description The direction, as `GET .../chop/direction` answers it: the member now has `reference`, `reference_source: generated`, `reference_model` and, when there was one, `reference_prompt`. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description No image model can draw it now. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/songs/{track}/{variant}/chop/cast/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Approves the reference pictures of the cast
         * @description The person approves the pictures as they are now (`cast_approved: true` in the treatment). Every member must have one (`422` otherwise, naming who lacks it). A video with `continuity: cast` or `continuous` is made only from approved pictures; any later change of the cast takes the approval back.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The direction. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/songs/{track}/{variant}/chop/prompts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * The director writes the image and video prompts of every piece
         * @description From the APPROVED treatment (`422` without it) the director writes each piece's image prompt, video prompt, camera, singer on camera and continuity note, in batches of 8 pieces, each batch given the treatment and the last two pieces written so the character and the look stay the same. A batch the model cannot write (asked twice) comes from the fallback, marked `by: fallback` with the reason in `note`. With `only_missing` only the pieces that have no prompts are written (the new halves after a change of the cuts) and the others are left as they are. `pieces.json` and `prompts.md` are made again.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        only_missing?: boolean;
                        /** @description How many pieces of each chorus show the singer singing on camera (1 when absent); the check asks the model again once and marks the pieces in `review`. */
                        singer_share?: number;
                        /** @description The provider that writes (empty: the one the assistant task is routed to). */
                        provider?: string;
                        /** @description The model (empty: the provider's default for the task). */
                        model?: string;
                    };
                };
            };
            responses: {
                /** @description `{folder, direction: {treatment: {logline, look, arc, cast: [{name, description, singer?}], by, approved, note?, provider?, model?}, pieces: [{from_sample, to_sample, image_prompt, video_prompt, camera, shot_size, energy, cast, singer_on_camera, continuity_note, by, note?, review?, provider?, model?}]}, written, pieces, review?, fallback?, suggestion?}`: what is written and how many of the `pieces` of the chop have prompts. `image_prompt` ends with the style of the treatment, put there once by Veritmo. `review` lists the faults the checks found (shared tail, the same camera or shot size three times in a row, the same continuity note, the singer on camera without being in the piece, a cast member or a lens size never used, chorus and verse with the same energy) that the model did not put right when asked again; a piece with the same picture as another is asked again naming it and, if it repeats, written by the fallback (`by: fallback`, never with the music prompt of the song). `provider` and `model` say what wrote each piece. In the answer, `review` and `fallback` count those pieces and `suggestion` says to route the assistant task to a larger model. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/songs/{track}/{variant}/chop/prompts/{n}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * The person changes the prompts of one piece
         * @description Only the fields sent change (`image_prompt`, `video_prompt`, `camera`, `singer_on_camera`, `continuity_note`); the piece is marked `by: user`. The other pieces are not touched. A piece needs an image prompt and a video prompt (`422` otherwise); `404` if the chop has no piece `n`.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                    /** @description The number of the piece, from 1. */
                    n: number;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        image_prompt?: string;
                        video_prompt?: string;
                        camera?: string;
                        singer_on_camera?: boolean;
                        continuity_note?: string;
                    };
                };
            };
            responses: {
                /** @description `{folder, direction: {treatment: {logline, look, arc, cast: [{name, description, singer?}], by, approved, note?, provider?, model?}, pieces: [{from_sample, to_sample, image_prompt, video_prompt, camera, shot_size, energy, cast, singer_on_camera, continuity_note, by, note?, review?, provider?, model?}]}, written, pieces, review?, fallback?, suggestion?}`: what is written and how many of the `pieces` of the chop have prompts. `image_prompt` ends with the style of the treatment, put there once by Veritmo. `review` lists the faults the checks found (shared tail, the same camera or shot size three times in a row, the same continuity note, the singer on camera without being in the piece, a cast member or a lens size never used, chorus and verse with the same energy) that the model did not put right when asked again; a piece with the same picture as another is asked again naming it and, if it repeats, written by the fallback (`by: fallback`, never with the music prompt of the song). `provider` and `model` say what wrote each piece. In the answer, `review` and `fallback` count those pieces and `suggestion` says to route the assistant task to a larger model. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/songs/{track}/{variant}/chop/prompts/{n}/rewrite": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * The director writes one piece again
         * @description Writes piece `n` again with the approved treatment and the prompts of the pieces before and after it in view, and the person's `instruction` (up to 600 characters) if given. Only piece `n` changes. A model that cannot write it (asked twice) is a `502` and the piece keeps what it had: a rewrite never puts the fallback over a good piece.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                    /** @description The number of the piece, from 1. */
                    n: number;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        /** @description What to change in the piece, in the person's words. */
                        instruction?: string;
                        /** @description The provider that writes (empty: the one the assistant task is routed to). */
                        provider?: string;
                        /** @description The model (empty: the provider's default for the task). */
                        model?: string;
                    };
                };
            };
            responses: {
                /** @description `{folder, direction: {treatment: {logline, look, arc, cast: [{name, description, singer?}], by, approved, note?, provider?, model?}, pieces: [{from_sample, to_sample, image_prompt, video_prompt, camera, shot_size, energy, cast, singer_on_camera, continuity_note, by, note?, review?, provider?, model?}]}, written, pieces, review?, fallback?, suggestion?}`: what is written and how many of the `pieces` of the chop have prompts. `image_prompt` ends with the style of the treatment, put there once by Veritmo. `review` lists the faults the checks found (shared tail, the same camera or shot size three times in a row, the same continuity note, the singer on camera without being in the piece, a cast member or a lens size never used, chorus and verse with the same energy) that the model did not put right when asked again; a piece with the same picture as another is asked again naming it and, if it repeats, written by the fallback (`by: fallback`, never with the music prompt of the song). `provider` and `model` say what wrote each piece. In the answer, `review` and `fallback` count those pieces and `suggestion` says to route the assistant task to a larger model. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description The model could not write the piece. */
                502: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/songs/{track}/{variant}/chop/project": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Makes the video project of a chopped song, one piece at a time
         * @description Makes a video project from the chop of the song (chop it first; the prompts of the director are used when the pieces have them; a piece that shows a picture or a page and has none is asked of the director when the treatment is approved (`provider` and `model` choose the model), and only when there is no approved treatment is it made from the treatment's look with a warning). A piece of a new chop that kept its lines and moved its cuts so that it overlaps more than half of a piece of the chop before keeps that piece's prompts. A piece that needs more than one clip of the engine is ONE shot: the clips after the first go on from the one before (`depends_on`, the scene format) and only the first starts from the piece's picture. `yaml` is the project it is made like (output, defaults with the models, the resolution and the animation engine, look); its scenes, soundtrack and subtitles are replaced: the song is the soundtrack, the output has the chop's frame rate and every piece is one scene (or a few) of exactly the piece's frames. A `generated` piece (the default) is a picture from its image prompt animated from its video prompt: how many frames each clip is asked for comes from the grid and the frame rate of the project's animation engine (Wan, LTX-2.3, MiniMax-H3, AnimateDiff... or the `max_clip_seconds` given), a clip is only trimmed, never looped, and a piece longer than one clip is made of several that add up to its frames. A `picture` is the picture with a slow camera move, a `clip` a clip of the sources of the song's project (from `clip_start`, which must be long enough) and a `motion` a page of typography with the piece's lines (and only those: a motion piece with no lines writes no words of its own and no section name, at most the title of the song on the first or the last, and one that shows its lines has lyrics `none` unless it asks). The `outro` piece of a chop that kept its silent end is `black` unless it asks for another kind and never has lyrics. The lyrics are drawn over the finished video, per piece `none`, `subtitle` or `karaoke` (the project gets an ASS file in its sources and a `subtitles` block); a karaoke piece with lines the model did not sing as written is a subtitle, and says so in `warnings`. The pieces are cut exactly at their boundaries unless a `crossfade` is asked for (and then `warnings` says the cuts move). With `dry_run` nothing is made and the project that would be is answered.
         *      What the server completes in the base (the files of the animation engine, `output.file`, and the image model with its sampler and steps when it names none) is told in `warnings`, and none of it is locked: whatever the base writes is kept, and the project can be changed afterwards with `PUT /api/projects/{id}/config`. `image_models` says what else there is for the pictures, so the person sees what they have and what choosing it means on this machine: `[{id, name, description?, styles?, value, current?, default?, fits, reason?, vram_mb?, min_ram_gb?, size_bytes?, steps?, seconds_per_picture?, measured?, quality?, commercial?, license?, commercial_note?, no_adult?, adult?}]`, the installed models that draw, each with whether it fits the card and the RAM (`reason` when not), what it needs, the steps it would draw with, the seconds a picture takes at the video's resolution (`measured` says whether the figure was measured on this model or is a rule of thumb) and what its licence allows. `current` marks the one the project has and `default` the one the server picks when the base names none. To draw with another, send its `id` as `image_model`.
         *     The `yaml` only has to name what it wants to change: an empty `output.file` of a video project is completed with `out/<id>.mp4` and the model files of its animation engine that it leaves empty (`defaults.animate`: `diffusion_model`, `llm`, `vae`, `audio_vae`, `connectors` for LTX-2.3; the first four for MiniMax-H3; Wan and AnimateDiff are not completed) with the ones installed on the machine; what the `yaml` writes itself always wins. Each thing completed is one line of `warnings`, `<field> was not set: <value>` (for example `defaults.animate.vae was not set: models/video/...`). An engine that is not installed and whose files the `yaml` does not name is a `422` that names the engine. An id that already exists is a `409`, answered before anything else.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    track: string;
                    variant: number;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description The new project (not needed with `dry_run`). */
                        id?: string;
                        /** @description The scenes.yaml the new project is made like. */
                        yaml: string;
                        /**
                         * @description What the pieces that choose nothing show (none when empty).
                         * @enum {string}
                         */
                        lyrics?: "none" | "subtitle" | "karaoke";
                        /** @description Seconds of dissolve between pieces (0: cut exactly). */
                        crossfade?: number;
                        /** @description The longest clip of the engine when the project's settings are not the wanted one. */
                        max_clip_seconds?: number;
                        /**
                         * @description `keyframes`: `cast`, and every clip of a section has its own first picture (the member's reference redrawn with another seed) and ends on the first picture of the next clip (`end_from`), across pieces: nothing is made from a decoded frame of another clip. Needs an engine with a last frame (LTX-2.3); not with `continuous`. `pieces[].continues` is the scene that ends on this piece's first picture and `pieces[].ends_on` the scene this piece's last clip ends on. `look` (default): every picture is drawn from its prompt. `cast`: the first picture of a shot that shows a member of the cast is that member's reference picture redrawn in the shot by an editing model (FLUX.1 Kontext or Qwen-Image-Edit; `defaults.retouch` of the project), so the member keeps their face; needs a treatment whose cast pictures are approved (`422` otherwise, saying what is missing) and an editing model installed. The pieces answer `cast`: whose picture they redraw. `continuous`: `cast`, and inside a section (the pieces with the same section tag; a song without tags is one section) each generated piece goes on from the last clip of the one before (`depends_on` in its first scene: its first picture is that clip's last frame, and the scenes are made one after the other), until the chain has `chain_clips` clips (default 4; a piece is never cut in the middle, so a chain can go over by the clips of its last piece), after which the next piece starts again from its own picture (the cast's, when it shows a member) and `warnings` says so; every clip that goes on from another has `refresh: <reference>` (its first frame is redrawn lightly by the editing model with the cast's reference, strength `defaults.retouch.refresh_strength`, 0.3 by default, then its colours go back to the chain's first picture; measured: a face 2.3 times closer to the reference for 12 % more time); a piece that is not an animated picture of the pipeline (a clip of yours, a page of motion, a still, black) cuts the chain. The pieces answer `continues` (the scene whose last frame their first picture is) and `chain_clips` (how many clips their chain has after the piece).
                         * @enum {string}
                         */
                        continuity?: "look" | "cast" | "continuous" | "keyframes";
                        /**
                         * @description With `continuity` other than `look`: the editing model that redraws the cast's references. Empty (the default): Ideogram 4.6 when it is ready (installed, `bin/sd-ideogram` built, it fits the machine and its non-commercial licence is accepted on this server), else the best of FLUX.1 Kontext and Qwen-Image-Edit that is installed; with `continuity: continuous` the default is Kontext or Qwen when one is installed, because only they refresh the chained clips with the reference. `ideogram`: Ideogram 4.6, which looks at up to four references at once, so a shot shows every member the director names (the first reference is `retouch`, the rest `retouch_refs`, and the prompt names each by the position of their picture and their look; `pieces[].cast` lists them comma separated); `422` says what is missing: not installed, `bin/sd-ideogram` not built, does not fit the machine, or its licence not accepted (`accept_licence` when its catalog entry is downloaded). With it `continuity: continuous` does not refresh the chained frames (a warning says so). `kontext`: the best of FLUX.1 Kontext and Qwen-Image-Edit, which edit ONE picture: a shot that shows several members redraws the first and `warnings` says who was left out.
                         * @enum {string}
                         */
                        retouch_engine?: "" | "ideogram" | "kontext";
                        /** @description With `continuity: continuous`: how many clips a chain may have before the next piece starts again from its own picture (0 or absent: 4). A negative number is a `422`. */
                        chain_clips?: number;
                        /**
                         * @description Lip sync is experimental and the result is poor (the mouth is redrawn at low resolution and can look soft or pasted on). Leave it off unless you want to try it. EXPERIMENTAL, off by default: with `true` the scenes of the shots where the singer is on camera while a line is sung (`shots[].singer`) in a `close` or `medium` shot get `lipsync: true` (a `wide` or `detail` shot is not marked and a warning names its piece; a piece with no shot size is marked, with a warning), and the service leaves a clip as it is, a scene marked by hand included, when its face is under about 100 px tall in most frames or goes away for longer than its hold and a run re-syncs their mouth to the voice of the song (the vocal stem of the soundtrack, made once with demucs) after their clip is made. It needs the lip-sync service, installed and started from Environment, with its models made by `scripts/export-lipsync-models.sh`; the project is made all the same when it is not (the `warnings` say why) and a run keeps the plain clips, saying why, until it is: a lip sync never fails a run. The answer carries the sentence above once in `warnings` and `lipsync_scenes`, how many scenes were marked. `GET /api/music-motion/catalog` lists it in `experimental` with its availability.
                         * @default false
                         */
                        lipsync?: boolean;
                        /**
                         * @description The colour grade of the clips, on unless `false`: the project gets `output.colour_grade` (with the singer's cast reference, or the first picture of the run when the cast has none, as the reference) and, before the clips are joined, a run measures the skin of each clip and brings its saturation down (`eq=saturation`, one factor for the whole clip, never below 0.5: the largest one with which the skin measured on the clip's frames falls to the limit) when its skin is more than 15 % more colourful than the reference's; what it measured is left in `cache/colour-grade.json` and the run says how many clips it brought down. The project's negative prompt, when it has none, is `oversaturated, red skin` (a model run without guidance, like Krea 2 turbo, does not read it: the grade is what corrects it), and the style every image prompt ends with says `natural skin tones`. Turn it off with `false`.
                         * @default true
                         */
                        colour_grade?: boolean;
                        dry_run?: boolean;
                        /** @description The dashboard that makes the project, stored as `client:` in its `scenes.yaml` and shown in the listings like the one of `POST /api/projects` (absent: the `client:` the base names, else `embedded`). A name that is not valid is a `422` and nothing is made. The project also keeps the song it was made from (`song` of `GET /api/projects`). */
                        client?: string;
                        /** @description The id of the image model the pictures are drawn with: one of `image_models` of the answer (an installed model of the catalog that draws, under a licence already accepted and that fits the machine). It replaces the one the base names and brings its own steps; empty keeps what the base names, or the best installed that fits when it names none (`warnings` says which). `422` with the reason for an id that is not in the catalog, is not installed, is an editing model, has a licence not accepted yet or does not fit. */
                        image_model?: string;
                        /** @description Which model writes the prompts of the pieces that have none (empty: the one the assistant task is routed to). */
                        provider?: string;
                        /** @description The model, for `provider`. */
                        model?: string;
                        /** @description What each piece shows, by its number (from 1); a piece not named is generated. */
                        pieces?: {
                            [key: string]: {
                                /**
                                 * @description `black` is a black picture, the default of an `outro` piece. A `picture` of more than 4 s is animated (the project has an animation engine) or cut into shots of at most 4 s (it has none), and `warnings` says so.
                                 * @enum {string}
                                 */
                                kind?: "generated" | "picture" | "clip" | "motion" | "black";
                                /** @enum {string} */
                                lyrics?: "none" | "subtitle" | "karaoke";
                                /** @description A video of the sources of the song's project, for `clip`. */
                                clip?: string;
                                /** @description The second of the clip the piece starts from. */
                                clip_start?: number;
                                /** @description For `clip`: keep the sound of the clip, under the song (-18 dB). By default the sound of a clip is dropped and the song is the only sound. `422` on any other kind. */
                                clip_audio?: boolean;
                            };
                        };
                    };
                };
            };
            responses: {
                /** @description A dry run: `{yaml, pieces: [{n, kind, lyrics, scenes, frames?, parts?, seconds, singer?, cast?, continues?, ends_on?, chain_clips?, outro?}], warnings?, image_models?, lyrics_file, shots?, lipsync_scenes?}`. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description `{id, yaml, pieces: [{n, kind, lyrics, scenes, frames?, parts?, seconds, singer?, cast?, continues?, ends_on?, chain_clips?, outro?}], warnings?, lyrics_file, shots?: [{scene, piece, start, end, singer?}]}`: the project that was made. In `pieces`, `scenes` are the ids of the scenes of the piece, `cast` the cast member whose reference picture the piece redraws (continuity `cast` or `continuous`; absent when it shows nobody), `continues` the scene whose last frame the first scene of the piece goes on from (continuity `continuous`, same section; absent when it starts from its own picture) and `outro` is true for the silent end kept as a piece. Real examples are in `docs/requests/samples/`. A `422` is `{error: {code: validation_failed, message}}`; the messages (no reference picture, cast not approved, no treatment, no editing model, unknown continuity) are listed in `docs/requests/samples/README.md`. `shots` are the clips of the generated pieces, each at its place in the song (seconds), and `singer` marks a shot (and its piece) where the singer is on camera while a line is sung as written; it is only a mark, nothing is made differently unless `lipsync` asked for, and it is kept in the project's sources as `shots.json` so the lip-sync step can find each clip in the song. A piece's clips can be sent to the video track of a music-motion piece of the same song with `POST /api/music-motion/pieces/{id}/video/from-project`. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/lyrics": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Puts, changes or takes away the lyrics of a videoclip that exists
         * @description The video project of a chopped song (made with `POST /api/projects/{id}/songs/{track}/{variant}/chop/project`, which says the song it comes from in `song` of `GET /api/projects/{id}`) draws its words over the joined video from a subtitles file. This writes that file (`sources/lyrics.ass`) and the `subtitles` block of the project again, with the same rules `chop/project` uses for `lyrics` (the mode of the pieces that choose none, and `pieces` for the ones that do; a page of typography that shows its own lines and the silent end show none unless named; a karaoke piece with lines the model did not sing as written is a subtitle and `warnings` says so), and changes nothing else: the scenes and the cache are as they were, so the next run only draws the words again over the clips already made. With `none` (or no piece showing words) the block and the file go. What was chosen per piece when the project was made is not kept: send `pieces` again for the ones that must differ. The definition it replaces is kept as a version (`reason: lyrics`). `404` for a project that does not exist, `409` while the project has an active or queued run, `422` for a project with no `song_source` (it does not come from a chop), a chop that is not there any more or has other pieces than the project (send `from: project`), no words heard with `from: project`, a `from` that is not valid, a `lyrics` or a piece mode that is not `none`, `subtitle` or `karaoke`, or a piece the chop does not have; `400` for a key of `pieces` that is not a number.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /**
                         * @description What the pieces that are not named in `pieces` show.
                         * @enum {string}
                         */
                        lyrics: "none" | "subtitle" | "karaoke";
                        /** @description What each piece shows, by its number (from 1). */
                        pieces?: {
                            [key: string]: "none" | "subtitle" | "karaoke";
                        };
                        /**
                         * @description Where the pieces and their words come from. `chop` (the default): the lines of the song's chop, which must have the project's pieces (`422` when the song was chopped again since: the message says to send `project`). `project`: the pieces of the project itself, each where its scenes fall in the song (the scenes follow one another from the start of the song, as the chop's pieces did), and the words heard in the song (`POST /api/music-motion/pieces/{id}/transcribe`; `422` when none were heard), spread over the pieces by the time each word starts. It needs no chop and no same pieces, so a video made from a chop that heard no words (cuts by bars) gets its words later, over the clips already made. With a crossfade the times are the song's, as in `chop/project`.
                         * @default chop
                         * @enum {string}
                         */
                        from?: "chop" | "project";
                    };
                };
            };
            responses: {
                /** @description Done. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** @description Whether the project has subtitles now (some piece shows words). */
                            lyrics_file: boolean;
                            pieces: {
                                n: number;
                                /** @enum {string} */
                                lyrics: "none" | "subtitle" | "karaoke";
                            }[];
                            warnings?: string[];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/sources/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Uploads a source (audio, a picture, a video, a Blender file, a font or a 3D model)
         * @description Raw body (the file), up to 256 MB. A `.glb` is a 3D model (binary glTF, up to 32 MiB): it is read before it is stored and a file that is not a usable model, that keeps its data in another file or whose pictures point outside the sources is a `400` that says why and nothing is stored; in the list it has `kind: model` with its `clips`, `triangles` and `needs` (the pictures of the sources it refers to). `.mp3`, `.wav` and images (`.png`, `.jpg`, `.jpeg`, `.webp`, for a scene's own image) are stored as they are; a video (`.mp4`, `.mov`, `.mkv`, `.webm`, `.avi`) is converted: its audio is extracted to `<name>.mp3` with ffmpeg and the video is not kept (the response gives the stored name). An existing name answers 409 and is not replaced; a video with no audio or that ffmpeg cannot read answers 422; without ffmpeg, 503.
         */
        put: {
            parameters: {
                query?: {
                    /** @description `clip`: the upload is a scene's own video (`.mp4`, `.mov`, `.webm` or `.mkv`); it is stored as is in `sources/` and listed as `kind: video`. `picture`: the upload is a scene's starting image. It accepts an image (`.png`, `.jpg`, `.jpeg`, `.webp`), a GIF or a video; a GIF or a video is reduced to its first frame (`<name>.png`, the original is not kept). The response includes `metadata` when the file carried generation data (prompt, negative, seed, steps, cfg, model). Without this parameter everything works as before (a video is still converted to audio). */
                    as?: "picture" | "clip";
                };
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    name: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "audio/mpeg": string;
                    "audio/wav": string;
                    "application/octet-stream": string;
                };
            };
            responses: {
                /** @description Uploaded. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            name?: string;
                            /** @description Only with `as=picture` and if the file carried generation data; all fields are optional. */
                            metadata?: {
                                prompt?: string;
                                negative_prompt?: string;
                                /** Format: int64 */
                                seed?: number;
                                steps?: number;
                                cfg_scale?: number;
                                sampler?: string;
                                model?: string;
                                width?: number;
                                height?: number;
                                strength?: number;
                            };
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                /** @description The file exceeds the limit. */
                413: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                422: components["responses"]["Unprocessable"];
                /** @description A video needs ffmpeg and it is not installed. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        /**
         * Deletes a source
         * @description Answers 409 while a track of the project uses it, while a scene's 3D description places it (a model) or places a model that needs it (a picture), naming the scene, or while a run is active.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/artifacts/{path}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Serves a project file (video, image, audio, manifest…)
         * @description Read-only; the path is confined to the project. It supports Range
         *     requests, also for music audio (`.mp3` as `audio/mpeg`,
         *     `.wav` as audio) so playback can seek forward and back. For `<img>`, `<audio>` and `<video>`, `?ticket=` is used (see
         *     `POST /api/auth/ticket`) because they cannot send headers.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Ticket from `POST /api/auth/ticket`, for clients that cannot send headers. */
                    ticket?: components["parameters"]["Ticket"];
                    /** @description To share the file: `true` serves a copy of a PNG or an MP4 without the recipe Veritmo wrote in it (and the generation text of other tools), `all` without any text of the file either. The file in the project keeps its recipe. Other kinds of file are served as they are; `400` for another value; `500` when the recipe cannot be taken out (the file is never served with it). */
                    strip?: "true" | "all";
                };
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    /** @description Path relative to the project, e.g. `out/demo.mp4`. */
                    path: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description File content. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "*/*": string;
                        "audio/mpeg": string;
                        "audio/wav": string;
                    };
                };
                /** @description Partial content (Range), e.g. a stretch of a music track's audio. */
                206: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/import/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Converts a JSON/HTML dataset into a scenes.yaml (creates nothing) */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description Content of the JSON or HTML. */
                        content: string;
                        project?: string;
                        silence_seconds?: number;
                        /**
                         * @description video (default) writes scenes; motion writes motion graphics scenes (description + Duration:, Overlay: and other markers); music writes tracks (style + Lyrics: + markers); models3d writes the models of a project of that mode (the lines before the first marker are the prompt of one object; `Engine:`, `Detail:`, `Variants:`, `Seed:`, `Image:` (a file of the sources) and `Adult:` set one field each; an id is made plain and unique with a warning; `output_mode` does not apply). A censored server refuses a dataset with `Adult: true` with `content_not_allowed` (`422`).
                         * @enum {string}
                         */
                        mode?: "video" | "motion" | "music" | "models3d";
                        /**
                         * @description images makes the project an images project (`output.mode: images`); only for a scenes dataset (not `mode` music or motion).
                         * @default video
                         * @enum {string}
                         */
                        output_mode?: "video" | "images";
                        /** @description The files of the 3D scenes the entries name with a `Blender: <name>.scene.json` line (modes `video` and `motion`), by name (a plain `.scene.json` name; at most 20 files and 1 MB in all). Each is checked as a hand-written description is; a bad name is `400`. What is wrong with them comes back in `warnings`. */
                        descriptions?: {
                            [key: string]: {
                                [key: string]: unknown;
                            };
                        };
                    };
                };
            };
            responses: {
                /** @description Preview. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            yaml?: string;
                            /** @description A scene that names a 3D description that is not in `descriptions` (the project cannot be created without it), a description no scene names and one that does not pass the checks. */
                            warnings?: string[];
                            report?: {
                                [key: string]: unknown;
                            };
                            entries?: number;
                            imported?: number;
                            silent?: number;
                            /** @description Instrumental tracks (mode=music only). */
                            instrumental?: number;
                            rejected?: number;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/import/file": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Opens a picture, video, song, 3D model or ComfyUI workflow and says how it was made, to make it again or use it as a dataset entry (creates nothing)
         * @description Reads the recipe a file carries: the one Veritmo writes in every PNG and MP4 it makes (the `parameters` text, a `veritmo.dataset` entry and a `veritmo.recipe`),
         *     or the API graph ComfyUI leaves in its own pictures and videos (`prompt`), which is translated to a scene for the common cases (text to image, image to image,
         *     chains of LoRAs, Wan and LTX image to video) and lists what it could not translate in `report` (`differs`). The file is the body (`Content-Type: application/octet-stream`) or the
         *     `file` part of a `multipart/form-data` form, up to 512 MB; it is read by its content, not its name. PNG, WebP, MP4/MOV/WebM/MKV, MP3, WAV, FLAC, Ogg/Opus and GLB are opened (the
         *     others are `415`). A song, a 3D model, a graphic and a final video (made again from the recipes of its parts) are made again like a picture or a clip.
         *
         *     A **ComfyUI workflow saved as `.json`** (ComfyUI's *Save (API format)*: an object whose keys are node ids, each with a `class_type` and its `inputs`; the same graph that
         *     is read from the `prompt` of its pictures, also when wrapped as `{"prompt": graph}` with the editor graph beside it as `workflow`) is opened too, by its content and
         *     not its name or `Content-Type`, and answers the same shape (`source: comfyui`). A workflow in the editor format (`nodes` and `links`) cannot be made again (its widgets are by position, not by name): when it names models with an
         *     address (`properties.models`, also inside its subgraphs) the answer is `200` with `kind: workflow`, `refused` saying why, no `again` or `dataset`, the `models` it names and
         *     the `install` plan to download them (each under the licence of its model page, see `install`); when it names none it is `422` and says to save it again with *Save (API format)*; any other JSON (a dataset, a `scenes.yaml` written as JSON, a list) is `415` with a message that says what is accepted; a graph over
         *     4 MiB is `422`.
         *
         *     The answer lists the `models` the file names with what this server has of each (`present`; `missing` with the catalog entry that can install it; `unknown`,
         *     not in the catalog; `licence`, whose licence nobody accepted here). `again` is a `scenes.yaml` with the same settings and seed, to create the project with
         *     `POST /api/import/confirm`; it is empty, with the reason in `refused`, when a model needs a licence that was not accepted (the item only: `dataset` is still
         *     given) or the file is of a kind that cannot be made again yet. `dataset` is the text to send as `content` of `POST /api/import/preview` to use the item as an
         *     entry of a dataset. A file that depends on pictures it does not carry lists them in `inputs`.
         *
         *     When the file needs models, LoRAs or programs this server does not have, `install` is the plan to get them: what to install (a catalog entry brings its whole set of
         *     files and the programs its engine runs on, without duplicates), what is already here, the licences to accept, the keys missing, the disk it takes, how the result runs
         *     on this machine and what cannot be resolved with what to do. An address a ComfyUI workflow recorded for a model is proposed only on an allowed host (`import_hosts` in
         *     `PUT /api/settings`, plus huggingface.co, civitai.com and github.com) and in a safe format (`.safetensors`, `.gguf`); a pickled file (`.ckpt`, `.pt`) is never installed.
         *     `install_id` names the plan for an hour: `POST /api/import/install` carries it out and `POST /api/import/drop` gives it a file it asked for.
         *
         *     The recipe never names a directory, a user or a host on this machine; an older file, or one whose owner chose a lower level of `metadata`, carries less.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/octet-stream": string;
                    "multipart/form-data": {
                        /** Format: binary */
                        file: string;
                    };
                };
            };
            responses: {
                /** @description What the file carries. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** @enum {string} */
                            source: "veritmo" | "comfyui";
                            /** @description What the file is: `picture`, `clip` or `video` (a final video) for Veritmo's; `picture` or `clip` for a ComfyUI graph. */
                            kind: string;
                            /** @description The recipe of a file Veritmo made (version, mode, kind, project, engine, model, settings, LoRAs, references, files, parts, licences). */
                            recipe?: {
                                [key: string]: unknown;
                            };
                            /** @description The text of the file's `parameters` layer, in the format of the usual image tools. */
                            parameters?: string;
                            models: {
                                file: string;
                                role?: string;
                                /** @enum {string} */
                                state: "present" | "missing" | "unknown" | "licence";
                                catalog_id?: string;
                                name?: string;
                                /** @description The id of the licence that must be accepted (`POST /api/downloads` with `accept_licence`). */
                                licence?: string;
                                sha256?: string;
                            }[];
                            inputs?: {
                                role: string;
                                name?: string;
                                sha256?: string;
                            }[];
                            /** @description What the file was made on that is not in it and that nobody can download: a song the person brought (`song`) or, for a lyric video, the video of theirs it is drawn over (`video`). The one who opens the file has to bring it (the hash says whether it is the same one). */
                            sources?: {
                                /** @enum {string} */
                                kind: "song" | "video";
                                title?: string;
                                sha256?: string;
                                seconds?: number;
                                /** @enum {string} */
                                state: "bring";
                            }[];
                            report?: string[];
                            /** @description What is offered is not exactly what made the file. */
                            differs: boolean;
                            /** @description A scenes.yaml that makes the item again; empty when refused. */
                            again?: string;
                            refused?: string;
                            /** @description The dataset entry, to send as `content` of `POST /api/import/preview`. */
                            dataset?: string;
                            /** @description The id of `install` for an hour (absent when there is nothing to install). */
                            install_id?: string;
                            install?: components["schemas"]["InstallPlan"];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description The file is larger than 512 MB. */
                413: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description The file is of a kind that carries no recipe. */
                415: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/import/plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Makes the plan of an opened file again with the addresses the person gives for the models it only names
         * @description A ComfyUI workflow saved in API format names its models by file name only. Each file in `install.unresolved` with `action: drop` can be given an address in `urls`
         *     (`{"<file name>": "<address>"}`); the plan is made again and those files come back in `install.install` as files outside the catalog: `outside`, `host`, `licence`
         *     (`hf:<owner/repo>` for Hugging Face, `outside:<host>` otherwise) with its `licences` and terms, `token` when the model is gated, `unverified` unless the host publishes a hash
         *     (`hash_from_host`, Hugging Face). The page of a Hugging Face file (`/blob/`) is turned into the address of the file (`/resolve/`). The name and the folder are the recipe's (a LoRA
         *     goes to `models/loras`). A host that is not allowed (huggingface.co, hf.co, civitai.com, github.com and `import_hosts` of the settings) or a pickle format stays unresolved and is
         *     listed in `skipped` with its reason. The same `install_id` goes on to `POST /api/import/install` and `POST /api/import/drop`; the plan keeps the addresses given so far, so a call
         *     carries only the new ones. A name that already has an address of the person's can be given another one, and an empty address (`""`) takes it back: the file returns to
         *     `install.unresolved` as it was when the file was opened. A name the plan does not know (neither waiting for an address nor with one given) is a `400`, and so is changing or
         *     taking back the address of a file that is already on the server (downloaded or dropped): delete it first. Nothing is downloaded.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        install_id: string;
                        /** @description File name to address; an empty address takes back the one given for that file. */
                        urls: {
                            [key: string]: string;
                        };
                    };
                };
            };
            responses: {
                /** @description The plan made again. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            install: components["schemas"]["InstallPlan"];
                            install_id: string;
                            skipped: {
                                item: string;
                                reason: string;
                            }[];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/import/install": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Installs what the plan of an opened file says, the part the person accepted
         * @description Starts the downloads of the items of `install` (see `POST /api/import/file`) through the downloads of the server, each checked against its SHA-256 (a file that is not
         *     the one expected is deleted and the download fails). A licence is accepted only when its id is in `accept_licences` (the server never accepts one), an address outside the
         *     catalog is followed only when it is in `confirm_urls`, and an item that needs a key that is not set is skipped. Programs are not installed here. `skipped` says what did
         *     not start and why. Follow each download with `GET /api/downloads/{id}`.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        install_id: string;
                        accept_licences?: string[];
                        confirm_urls?: string[];
                        /** @description Addresses for files the plan could not resolve, by file name (see `POST /api/import/plan`). Each is also followed only when it is in `confirm_urls`; one that cannot be followed is in `skipped`. `400` for a name the plan is not waiting for or an address that is not http(s). */
                        urls?: {
                            [key: string]: string;
                        };
                        client?: string;
                    };
                };
            };
            responses: {
                /** @description What started and what did not. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            downloads: {
                                id: string;
                                item: string;
                            }[];
                            skipped: {
                                item: string;
                                reason: string;
                            }[];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/import/drop": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Gives the plan of an opened file a model it asked for
         * @description A model that is not in the catalog and has no address is listed in `install.unresolved` with `action: drop`. Any file whose SHA-256 is the one the recipe recorded is accepted
         *     under the name the recipe gave it (a LoRA goes to `models/loras`, the rest to `models/`). The file is the body or the `file` part of a form; one that matches nothing the plan is
         *     waiting for is refused, so this puts nothing else in the models folder. When the recipe recorded no hash, give `name` (the file name of the item): it is accepted only for
         *     a name the plan waits for and only when it is a whole `.safetensors` (JSON header, every tensor inside the file) or `.gguf` (magic and version) file; there is no hash to compare,
         *     so the answer carries `unverified: true`. A name whose hash the recipe did record is refused with `422`.
         */
        post: {
            parameters: {
                query: {
                    install_id: string;
                    /** @description The file name of an unresolved item that has no recorded hash. */
                    name?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/octet-stream": string;
                };
            };
            responses: {
                /** @description Installed. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            name?: string;
                            sha256?: string;
                            /** @description True when the file was given by name: no hash was compared. */
                            unverified?: boolean;
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/import/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Creates the project with the previewed YAML
         * @description Never overwrites an existing id. The `descriptions` are written to the project's `sources/` before it is validated; the call is `422` and creates nothing when one does not pass the checks of a hand-written description, when no scene names it, or when a scene names a file that is neither given nor already there.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        id: string;
                        yaml: string;
                        /** @description The files of the 3D scenes the YAML names with `blender.build`, by name (at most 20 files and 1 MB in all). */
                        descriptions?: {
                            [key: string]: {
                                [key: string]: unknown;
                            };
                        };
                        /**
                         * @description replaces the `output.mode` of the YAML; `images` makes an images project.
                         * @default video
                         * @enum {string}
                         */
                        output_mode?: "video" | "images";
                    };
                };
            };
            responses: {
                201: components["responses"]["CreatedId"];
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/import/package/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * What a project package contains and what this machine lacks
         * @description The body is the package's `.zip` (`application/zip`). Returns the recipe (the files it uses, with their state on this machine), the catalog downloads that are missing grouped by package (`install`), the missing files the catalog does not know (`unknown`), the suggested id and whether it already exists (`id_taken`), and `ready` when nothing is missing. It creates nothing.
         */
        post: {
            parameters: {
                query?: {
                    lang?: "es" | "en";
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/zip": string;
                };
            };
            responses: {
                /** @description The report. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                /** @description The package is too large. */
                413: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/import/package/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Creates a project from a package
         * @description The body is the same `.zip`; `id` is the project identifier. It writes `scenes.yaml` and `sources/` (nothing else from the zip) and never overwrites an existing id. Missing models do not prevent it: the response says what to install (`install`, `unknown`) and `ready` if it can already generate.
         */
        post: {
            parameters: {
                query: {
                    id: string;
                    lang?: "es" | "en";
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/zip": string;
                };
            };
            responses: {
                /** @description `{id, ready, install, unknown}`. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
                /** @description The package is too large. */
                413: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/scenes/{scene}/motion": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The saved page of a motion graphic or an overlay
         * @description Reads the HTML page that a motion graphic scene (`motion_graphic`) or its overlay (`overlay`, with `?overlay=1`) has saved in `motion/`. Returns `{scene, overlay, exists, html, preview, duration, origin, summary, model, browser}`: `preview` is the same page ready for an isolated frame (content policy and virtual clock first; it is driven with `postMessage({type:"seek", t})`), `duration` the seconds it is fitted to (`?duration=` or the scene's estimate), `origin` is `generated` (as the model wrote it), `edited` or `supplied`. Without a page, `exists` is false.
         */
        get: {
            parameters: {
                query?: {
                    /** @description The overlay instead of the graphic. */
                    overlay?: "1";
                    duration?: number;
                };
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    /** @description Scene identifier. */
                    scene: components["parameters"]["SceneId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The page (or its absence). */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        /**
         * Saves by hand the page of a motion graphic or an overlay
         * @description Replaces the saved page. What is shown is checked without running it: a complete document and nothing loaded from outside (`400` otherwise). A run checks it again in the browser. Body `{html, overlay?}`; returns the same as the GET.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    /** @description Scene identifier. */
                    scene: components["parameters"]["SceneId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        html: string;
                        overlay?: boolean;
                    };
                };
            };
            responses: {
                /** @description The saved page. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/scenes/{scene}/motion/generate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Asks the model for a new page for a motion graphic or an overlay
         * @description Writes the page from the scene's saved description with the provider of the `motion_graphics` task, checks it in the browser (up to 3 attempts, giving the model back what failed) and replaces the saved one. Optional body `{overlay?, provider?}`. `503` without Chrome/Chromium or without a model, `409` if a run is in progress and the model loads on this machine, `422` if the model fails to produce a page that works.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    /** @description Scene identifier. */
                    scene: components["parameters"]["SceneId"];
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        overlay?: boolean;
                        provider?: string;
                    };
                };
            };
            responses: {
                /** @description The new page, as in the GET. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                /** @description A run is in progress. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                422: components["responses"]["Unprocessable"];
                /** @description The browser or the model is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/scenes/{scene}/motion/revise": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Changes the motion of a stored page from a request in words
         * @description Changes how the stored page of a motion graphic or an overlay moves without asking for a new page. The model of the `motion_graphics` task is shown the page (through the compression service when Settings has one on, which leaves the paint out and keeps the timeline; the page itself otherwise) and the request, and answers with the content of the page's `motion-timeline` block only. That block is checked (properties and ranges, curves, ids, selectors that match, nothing ending after the clip), written into the stored page with every other byte as it was, and the result goes through the same check in the browser as a new page. A timeline that fails is asked for again with the problem, up to 3 attempts. Body `{instruction, overlay?, provider?}`: `instruction` is the request in words ("slower entrances", "a bounce on the title"), up to 1000 characters. Only a page that declares its animation as a timeline can be revised; a page that animates with its own script has to be generated again. The page keeps its details: one the model wrote reads as `edited` afterwards, one saved by hand stays `supplied`. The stored page is replaced only if the revision works.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    /** @description Scene identifier. */
                    scene: components["parameters"]["SceneId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description How the motion should change, in words. */
                        instruction: string;
                        /** @description Revise the overlay's page instead of the graphic's. */
                        overlay?: boolean;
                        /** @description A provider of the routing, for this call only. */
                        provider?: string;
                    };
                };
            };
            responses: {
                /** @description The revised page, as in the GET of `/motion`, plus `revised: {provider, model}` (who retimed it). */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description The project or the scene does not exist */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description A run is in progress and the model loads on this machine. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description The page has no timeline block, or the model did not write a timeline that works after 3 attempts (the message carries the last problem). */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description The browser or the model is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/blender/descriptions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * A model writes the description of a 3D scene from an idea
         * @description Asks the model of the `motion_graphics` task for the description of a 3D scene (contract version 1 of the Blender engine, see `docs/SCENES_YAML.md`) of a scene `seconds` long, and stores it as `sources/<name>` only if it passes the checks of a hand-written one. The model is told what this project has (the length and the shape of the frame, the colours behind `bg`, `fg` and `accent`, the fonts `display` and `body` only when the design has them in the server's font pack, the tempo and the number of beats, or that keys are in seconds when there is no `defaults.motion.bpm`) and what the contract accepts. A description that breaks a rule, is not JSON, has no object or in which nothing moves is asked for again with the problems (each naming its place in the JSON), up to 3 attempts; then the answer is `422` with the last problems and the stored file is as it was. With `revise: true` the stored description is shown to the model and `idea` says how to change it (`404` if there is none). Body `{name, idea, seconds, revise?, provider?}`: `name` is a plain file name ending in `.scene.json`, `idea` up to 2000 characters, `seconds` from 0.5 to 600. The idea is data: whatever it says, only a description that passes the checks is stored. Answers `{name, description, resolved, provider, model, attempts}`: `description` is the file as the model wrote it (what a person edits), `resolved` the same with every key in seconds and every colour `#rrggbb`. `409` while a run is active and the model loads on this machine, `503` without a model, and the routing errors of the other model calls.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description A plain file name ending in .scene.json. */
                        name: string;
                        /** @description What the scene shows (or, with revise, how to change it). */
                        idea: string;
                        /** @description The length of the scene the description is made for. */
                        seconds: number;
                        /** @description Change the stored description instead of writing a new one. */
                        revise?: boolean;
                        /** @description A provider of the routing, for this call only. */
                        provider?: string;
                    };
                };
            };
            responses: {
                /** @description `{name, description, resolved, provider, model, attempts}`. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description The project does not exist, or `revise` is true and there is no such description. */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description A run is in progress and the model loads on this machine. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description No attempt gave a description that passes the checks; the message carries the last problems. */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description There is no model. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/blender/descriptions/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Reads a stored description of a 3D scene
         * @description Returns `{name, description, resolved}`: the file as it is stored and the same resolved with the project's tempo and design (every key in seconds, every colour `#rrggbb`; absent when the file does not parse as a description). It is not checked: a file edited by hand may be wrong and is shown anyway. The file is also listed in `GET /sources` with `kind: scene`. `404` if there is none.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description `{name, description, resolved}`. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                /** @description The stored file is not valid JSON. */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        /**
         * Saves by hand the description of a 3D scene
         * @description Stores a description written by hand after the same checks as the writer's (but not the quality floor it asks of a model: a still scene is allowed), against a scene `seconds` long. The length is not stored; a run checks the description again against the real length of the scene. A description that does not pass is refused with `400` naming each fault by its place in the JSON (`objects[3].keys[2].t: 9 is outside the scene`), and the stored file is as it was. Body `{description, seconds}`; returns the same as the GET. Once stored, a scene of the project may name it with `blender: {build: <name>}`.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    name: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description The description (contract version 1). */
                        description: Record<string, never>;
                        seconds: number;
                    };
                };
            };
            responses: {
                /** @description `{name, description, resolved}`. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/blender/descriptions/{name}/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * One frame of a stored description of a 3D scene
         * @description Draws the frame at second `t` of the stored description, as a scene `seconds` long would have it: small (`width` up to 960 pixels, 480 by default, the project's aspect), with few samples, **on the CPU** so that it never takes a card from a run (about a second). Answers the PNG and stores nothing. `400` when `t` is outside the scene, `width` is too big or the description does not pass the checks (the message names the faults), `404` when there is none, and `503` when Blender is not installed, with how to install it. Writing and revising descriptions need no Blender.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                    name: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description The second to draw. */
                        t: number;
                        /** @description The length of the scene. */
                        seconds: number;
                        width?: number;
                    };
                };
            };
            responses: {
                /** @description The frame. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "image/png": string;
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                /** @description Blender is not installed. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/blender/descriptions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Write or change the description of a 3D scene with no project
         * @description The writer of `POST /api/projects/{id}/blender/descriptions` for a client that has no project yet (the one-call generation): the model of the `motion_graphics` task writes the description of a scene `seconds` long for a frame of `aspect_ratio` (16:9 when it is not given), or, with `description`, changes that one as the idea says. It is told no design and no tempo: the keys are in seconds, colours are `#rrggbb` and a text cannot name a font. It is asked again with the problems up to 3 times and stores nothing. Same guards as the writer of a project: `409` while a run is active and the model loads on this machine, `503` without a model, `422` with the last problems when no attempt passes.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        idea: string;
                        seconds: number;
                        /**
                         * @default 16:9
                         * @enum {string}
                         */
                        aspect_ratio?: "16:9" | "9:16" | "1:1" | "4:3" | "3:4";
                        /** @description The description to change; without it a new one is written. */
                        description?: {
                            [key: string]: unknown;
                        };
                        provider?: string;
                    };
                };
            };
            responses: {
                /** @description The description. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            description?: {
                                [key: string]: unknown;
                            };
                            /** @description The same with every key in seconds. */
                            resolved?: {
                                [key: string]: unknown;
                            };
                            provider?: string;
                            model?: string;
                            attempts?: number;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description There is no model for the task. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/blender/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * One frame of a 3D scene description given in the body
         * @description The preview of `POST /api/projects/{id}/blender/descriptions/{name}/preview` for a description that is not stored: it is checked as a hand-written one against a scene `seconds` long (no design, no tempo, no font files), drawn at second `t` on the CPU (`width` up to 960 pixels, 480 by default, in the shape of `aspect_ratio`) and answered as a PNG. Nothing is stored. `400` when `t` is outside the scene, `width` is too big or the description does not pass the checks (the message names each fault by its place), and `503` when Blender is not installed, with how to install it.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        description: {
                            [key: string]: unknown;
                        };
                        t: number;
                        seconds: number;
                        /**
                         * @default 16:9
                         * @enum {string}
                         */
                        aspect_ratio?: "16:9" | "9:16" | "1:1" | "4:3" | "3:4";
                        width?: number;
                    };
                };
            };
            responses: {
                /** @description The frame. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "image/png": string;
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description Blender is not installed. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/videoclip/plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Plan for a music video from a song
         * @description Splits a song exported from a music project into shots: it distributes its duration among the lyrics sections (`[Verse]`, `[Chorus]`…) according to the text they sing and cuts each section into shots of about `shot_seconds` (6 by default; never more than 60 shots in total). Each shot carries the lyric lines it covers, a camera movement and its image prompt. With `ai: true` the assistant (Ollama, on CPU) writes a common look (`subject_prompt`) and each shot's image; if it cannot (or a run is in progress), the response carries a warning and the prompts come from the style and the lyrics. It creates nothing. `422` if the project is not a music one, the track or version does not exist or the song is gone.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        track_id: string;
                        /** @description Version (0 = the first). */
                        variant?: number;
                        shot_seconds?: number;
                        /** @description Fade between shots (0.8 by default). */
                        transition_seconds?: number;
                        ai?: boolean;
                        model?: string;
                        /** @description Shortest shot of a plan cut from the words of the song (4 by default). */
                        min_seconds?: number;
                        /** @description Longest shot of a plan cut from the words of the song (8 by default). */
                        max_seconds?: number;
                        /** @description Animation engine the clips will be made with (`wan` when empty); it sets the longest clip, so which shots are cut again for the model. */
                        engine?: string;
                        /** @description The longest clip, when the engine's default (5 s; 4 s for `animatediff`) is not the wanted one. */
                        clip_seconds?: number;
                    };
                };
            };
            responses: {
                /** @description `{title, caption, audio_file, audio_seconds, transition_seconds, subject_prompt, used_ai, warnings?, sections?, aligned_cuts?, cut: {by, piece?, words_source?, min_seconds?, max_seconds?, relaxed?, clip_seconds?, split_for_model?, snapped?, kinds?, note?, hear?}, shots: [{id, section, start, seconds, duration, lines?, motion, intensity, prompt, words?, cut?, snapped?, model_parts?}]}`. `duration` is how long the scene lasts (fades eat the end of each one except the last, so the video ends where the song does). `cut.by` says how the shots were cut. `song_map`: when a music-motion piece of the same song (project, track and version) has a song map whose words were heard (or put right by hand), the shots start where a line is sung (or at a pause inside a line longer than a shot, or on a bar where nothing is sung), on the nearest beat when that moves no word, each between `min_seconds` and `max_seconds` (4 and 8 s by default; `cut.relaxed` says the minimum had to be lowered to cut the song), and each carries the `words` sung inside it with their time in the song and the `lines` they make; `cut.piece` is the piece the words come from, `cut.words_source` how they were timed (`heard`, `heard-voice` or `edited`), `shots[].cut` how each shot's start was found (`start` for the first, then `line`, `pause`, `loudness`, `bar`, `beat` or `grid`; `grid` can fall inside a word held longer than a clip), `snapped` that it moved onto a beat and `cut.kinds` counts them (`loudness` is a clear change of volume). A shot longer than the engine's clip less the fade is cut again for the model only: its `model_parts` are the pieces the engine makes it in (`cut.split_for_model` counts such shots) and the shot keeps its cut. `estimate`: with no such piece the shots are cut as before and `cut.note` says why and `cut.hear` how to hear the words (make a piece of the song and `POST /api/music-motion/pieces/{id}/transcribe`) for better cuts. In an estimated plan the cuts between sections are moved to the clearest volume change of the song near where the text puts them (it reads the audio with ffmpeg; without it they follow the text): `aligned_cuts` is how many of the cuts between the `sections` sections were moved. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/videoclip": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Creates the video project of a song
         * @description Creates the (new) project `id` from a video `yaml` whose background music (`bgm.file`) is the song: it copies it into `sources/` with that name (the original stays) and validates the project; if anything fails it leaves nothing half-done. It never overwrites. `422` if the yaml is not a video one, has no `bgm.file` or its extension is not the song's.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        track_id: string;
                        variant?: number;
                        /** @description The new project. */
                        id: string;
                        yaml: string;
                    };
                };
            };
            responses: {
                201: components["responses"]["CreatedId"];
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/runs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Launches a run of the project
         * @description The options are equivalent to the CLI flags. The project is validated
         *     beforehand: an invalid one is never queued. One run per GPU at a time; the
         *     others wait in the queue. A music run whose generator runs as a service is refused before it is queued, with `422`, `error.code`
         *     `engine_not_running` and `error.reason` `not_running` when the service is stopped, or `error.code` `validation_failed` and `error.reason`
         *     `no_weights` when its model files are not installed: the message then ends with how to add them (Models in the dashboard, or `veritmo setup`
         *     → Manage → Add features).
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            /** @description Send `{}` to launch the run with the default values (the server also tolerates there being no body; the typed client only sends the body if the contract requires it). */
            requestBody: {
                content: {
                    "application/json": {
                        /** @description One index or several separated by commas, e.g. "0,1". Without it, a video or images project is planned over the cards no other run holds (see `gpu_plan` and `GET /api/projects/{id}/gpu-plan`). */
                        gpu?: string;
                        /**
                         * @description How the cards share the work of a video run. `auto` decides from the cards and the models: whole scenes on every card when each can animate, or the pictures on the cards that cannot animate and the videos on the ones that can (`phase`). `scene` gives whole scenes to each card, `phase` splits pictures and videos, `single` uses the fastest card. Empty is `auto` when no GPU is named and `scene` over the named ones otherwise. The plan and its reason are written in a `warn` event of the run (scene `_global`, "gpu plan (...)").
                         * @enum {string}
                         */
                        gpu_plan?: "auto" | "scene" | "phase" | "single";
                        keep_tmp?: boolean;
                        force?: boolean;
                        /** @description Id of a scene (or of a track in music mode). */
                        only?: string;
                        /** @default 2048 */
                        vram_warn_mb?: number;
                        /**
                         * @description With one card or none, the narration and the probe of up to N scenes ahead and the clip encoding are done while the card draws another scene (0: one phase after another). Ignored, with a warning, with several cards or with motion graphics and overlays; the result is the same.
                         * @default 0
                         */
                        overlap?: number;
                        /** @enum {string} */
                        mode?: "video" | "images" | "music" | "models3d";
                        /** @description With `only`: runs that animated scene (or videoclip piece) with its clip at half the width and height (a multiple of 16), the same prompt and the same seed, about a quarter of the time. The first picture is the one of the full render (and is cached for it); the video goes to `out/preview-<name>`, never over the real one. The run carries `preview: true` and `preview_seed`; put that seed in the scene's `seed` for the full render to be the same piece. `422` without `only`, for a scene that is not animated or in a project that is not a video. */
                        preview?: boolean;
                    };
                };
            };
            responses: {
                /** @description Run accepted. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            run?: components["schemas"]["Run"];
                            queue_position?: number;
                            /** @description Warnings that do not prevent the run; currently, that little space is left on the projects' disk. */
                            warnings?: string[];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/runs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Run history, most recent first */
        get: {
            parameters: {
                query?: {
                    project?: string;
                    /** @description With no `offset`, `client` or `sort` it is the first runs, as it always was. With any of them it is the size of a page (1 to 500). */
                    limit?: number;
                    /** @description Skips that many runs: asks for a page. `X-Total-Count` says how many runs match in all and `Link` where the other pages are. */
                    offset?: number;
                    /** @description Only the runs of those clients, comma separated: names, `embedded` (the dashboard of the server itself) or `unknown` (the API with no client given). */
                    client?: string;
                    /** @description `-created_at` (default, newest first) or `created_at` (oldest first). */
                    sort?: string;
                    /** @description Only the runs of projects of those types: `video`, `images`, `music`, `models3d` or `animation` (the pieces of the music-motion mode, projects `api-mm-`), comma-separated; anything else is 400. Without it the list has every run, as before. */
                    mode?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description List of runs. With `offset`, `client` or `sort` the headers `X-Total-Count` and `Link` say how many runs match (hidden projects are not counted) and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Run"][];
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/runs/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** A run */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Run identifier. */
                    id: components["parameters"]["RunId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The run (with `queue_position` if it is queued). */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            run?: components["schemas"]["Run"];
                            queue_position?: number;
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        /**
         * Deletes a finished run from the history
         * @description It only touches the history and its events; the generated files (video,
         *     images, tmp/) are not deleted. It cannot be undone.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Run identifier. */
                    id: components["parameters"]["RunId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Run deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/runs/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cancels a queued or running run */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Run identifier. */
                    id: components["parameters"]["RunId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Run cancelled. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            run?: components["schemas"]["Run"];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/runs/delete": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Deletes several finished runs at once
         * @description Send `ids` **or** a filter (`project`, `states`, `before`), not both.
         *     Queued or running runs are skipped.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        ids?: string[];
                        project?: string;
                        states?: ("succeeded" | "failed" | "cancelled" | "interrupted")[];
                        /** Format: date-time */
                        before?: string;
                    };
                };
            };
            responses: {
                /** @description Result of the deletion. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            deleted?: number;
                            skipped_active?: string[];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/runs/{id}/resources": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * VRAM, GPU utilization and RAM sampled during the run
         * @description The VRAM is that of the whole GPU during the run, so it includes
         *     any other process that uses it.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Run identifier. */
                    id: components["parameters"]["RunId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Samples and peaks. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["RunResources"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/runs/{id}/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Live run events (SSE)
         * @description For `EventSource`, not for a one-off request: «Try it out» does not
         *     work here. It replays all events and then follows live.
         *     Messages without `event:` (pipeline event), `run-state` and
         *     `stream-end`. The pipeline phases are `tts`, `probe`, `render`,
         *     `animate`, `clip`, `concat`, `export` and, in music mode, `compose` and
         *     `synth` (with the track id as `scene_id`). A video with background
         *     music adds, after `concat` and with `scene_id: "_global"`, `bgm` (the
         *     generated soundtrack) and `mix` (the final video). With a token use `?ticket=`.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Ticket from `POST /api/auth/ticket`, for clients that cannot send headers. */
                    ticket?: components["parameters"]["Ticket"];
                };
                header?: never;
                path: {
                    /** @description Run identifier. */
                    id: components["parameters"]["RunId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Event stream. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/event-stream": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/stats/phase-duration": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * How long a phase takes with a model, a size and a card, according to the history
         * @description The median and the 95th percentile of the seconds of a phase (`render`: per image; `animate`: per clip) done with the given model, resolution, steps (and, for an animation, frames) and card, from the executions of the last 90 days of runs that finished successfully. Phases that a run failed, that were cancelled or that were reused from the cache (they have no duration) are not counted. With fewer than `min_executions` executions there is not enough history: `enough` is `false` and no duration is given. `gpu` is the card name as given by `nvidia-smi`.
         */
        get: {
            parameters: {
                query: {
                    phase: "render" | "animate";
                    /** @description The model file (the diffusion one; for an animation, the engine's). */
                    model: string;
                    resolution: string;
                    gpu: string;
                    steps?: number;
                    frames?: number;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description What the history says. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PhaseDuration"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/gpu-plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Where a run would put its work among the cards, without starting it
         * @description What a run launched now with no GPU named would get: the cards it would use (`gpu`, as the `gpu` field of a run), the mode (`single`, `scene`, `phase` or `none`),
         *     which cards take the videos in the `phase` mode (`plan.animate`; the others only draw pictures) and the reason in one sentence. A card another run holds or waits
         *     for is left out (`cards[].busy`). It only reads: no run starts and no card is used.
         */
        get: {
            parameters: {
                query?: {
                    /** @description The choice a run would ask for; empty is `auto`. */
                    gpu_plan?: "auto" | "scene" | "phase" | "single";
                };
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The plan. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** @description The `gpu` value a run would get, e.g. "1,0"; empty when no card is pinned. */
                            gpu?: string;
                            gpu_plan?: string;
                            plan?: {
                                /** @enum {string} */
                                mode?: "single" | "scene" | "phase" | "none";
                                cards?: string[];
                                animate?: string[];
                                reason?: string;
                                warnings?: string[];
                            };
                            cards?: {
                                index?: number;
                                total_vram_mb?: number;
                                free_vram_mb?: number;
                                speed_factor?: number;
                                busy?: boolean;
                            }[];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/estimate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * A project's estimated time, with what this machine has taken
         * @description Adds up the image and animation phases that the project is going to run. For each one it uses the history median (see `GET /api/stats/phase-duration`) if there is enough and, if not, the catalog's measured table scaled by the card's speed. The rest (narration, probe, clip and join) is CPU and ffmpeg work: it comes from the history (per scene and the join) if there is enough of both parts and, if not, from the table (4 s per scene and 15 s), without scaling it by the card. It says where it comes from: `history`, `table` or `mixed`, and how many executions at minimum the history part relies on. With `project` that project's cache is read and the phases it will reuse add nothing (`cached_phases`). It does not cover music projects.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["EstimateRequest"];
                };
            };
            responses: {
                /** @description The estimate. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Estimate"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/stats": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Aggregated statistics of the history */
        get: {
            parameters: {
                query?: {
                    project?: string;
                    /** @description Only the runs of projects of those types: `video`, `images`, `music`, `models3d` or `animation` (the runs of the music-motion pieces, projects `api-mm-`), comma-separated. Without it the runs of animations are NOT counted (the same figures as `video,images,music,models3d`); ask for `animation`, alone or in the list, to bring them in. */
                    mode?: string;
                    /** @description Only the runs of projects made on `desktop` or `mobile` (those the Create page makes, named `mobile-…`), comma-separated. */
                    origin?: string;
                    /** @description Only the runs made by those servers (comma-separated names), when several share the history. */
                    server?: string;
                    /** @description Only the runs requested by those clients (comma-separated names, in the form `^[a-z0-9-]{1,32}$`): that of a generation API dashboard, `unknown` or `embedded` (the normal projects). Any other value gives `400`. */
                    client?: string;
                    /** @description RFC 3339 or YYYY-MM-DD (by default, the last 30 days). */
                    since?: string;
                    until?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Totals, duration, days, phases, cache, projects, types (`by_mode`) and GPUs. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["StatsResult"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/auth/ticket": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Requests a 10-minute ticket for streams and media
         * @description It works only as `?ticket=` on the events and the artifacts.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Ticket. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            ticket?: string;
                            /** Format: date-time */
                            expiresAt?: string;
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/environment/ollama/unload": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Frees the VRAM Ollama holds
         * @description Asks Ollama to unload all the models it has loaded (those it keeps after last use, `OLLAMA_KEEP_ALIVE`) and returns their names. If there are none, the list is empty. The environment report marks each GPU with `ollama_mb` (memory Ollama holds on it) and `low_vram` (less than 6 GB free).
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Models unloaded. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            unloaded?: string[];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                /** @description Ollama is unreachable. */
                502: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/environment": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Binaries, models, voices, LoRAs and GPUs of the machine
         * @description `content_mode` is `censored` (projects for over-18s do not exist for the API) or `strict` (only those marked as suitable); `edition` is `private` or `public` and is fixed when the program is built (see `docs/DEVELOPMENT.md`): there is no way to change it while running. The binaries include `ace-lm`, `ace-synth` and `ace-server` (music engine; `ace-server` is the server engine, `engine: server`; optional: their absence does not affect video or images) and the report lists in `music` the files of `models/music` and in `music_adapters` the installed LoRA adapters (one per file or folder). `ram` gives the machine's total and available memory (`total_bytes`, `available_bytes`). `ollama` gives the Ollama address in use (`host`), where it comes from (`source`: `setting`, `env` or `default`) and whether it is not this machine (`remote`), without contacting it; with a remote Ollama the Ollama VRAM-retention warning is not added to the GPUs. `disk` gives the free and total space of the projects' disk and whether it is low (`low`, below 20 GB or `VERITMO_MIN_FREE_GB`).
         */
        get: {
            parameters: {
                query?: {
                    lora_dir?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Environment report. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["EnvironmentReport"];
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/machine": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * What the computer is and what Veritmo can do with it
         * @description `tier` is the machine's level, from the verdicts below: `level` 1 to 4, `name` (`Mierder 🥔`, `Apañao`, `Majo`, `Bestia`, with their English names), `headline` ("Tu equipo es nivel ..."; it ends with "(experimental: Vulkan sin probar en tu tarjeta)" when the tier rests on a row that fits only as `experimental`), `experimental` (that, as a boolean, always present), `invite` (an invitation to send a machine report, empty unless `experimental`), and `can` and `cannot`, a plain sentence each in `es` and `en` about what works and what does not; the joke is in the name only and is about the machine. The machine (`machine`: `os`, `arch`, `ram_mb`, `cpu_model`, `cores`, `gpus`, `vulkan`, `notes`) and a verdict for every feature, grouped by area (`areas`). Each GPU has `vendor` (`nvidia`, `amd`, `intel`, `apple`), `name`, `vram_mb` (`null` when it could not be read), `backend` (`cuda`, `vulkan`, `metal`) and `experimental` (Vulkan). Each verdict is `yes`, `tight`, `no`, `experimental`, `cpu-slow`, `cpu-impractical` or `not-measured`, with a `reason` in Spanish (`es`) and English (`en`). For a GPU the usable memory is its total minus 400 MB and `yes` needs 1 GB to spare. `device` chooses what the verdicts are for: `auto` (default: the first card, or the CPU when there is none), `cpu` (the view of a machine without a card, whatever the machine has) or `gpu:<n>`; `device` in the answer says what it resolved to. `cpu_note` is present when the CPU is in play: almost everything can run there with plenty of time, and diffusion video takes hours per clip. It reads the system only (no program is started but `nvidia-smi` and `sysctl`) and changes nothing. It is the same answer as `veritmo machine --json`. Detection never fails as a whole: what could not be read is left empty and listed in `notes`. `400` for a `device` that is not one of those or a card the machine does not have.
         */
        get: {
            parameters: {
                query?: {
                    /** @description `auto`, `cpu` or `gpu:<n>`. */
                    device?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The machine and the verdicts. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": Record<string, never>;
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/install/manage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Opens the page that manages the install this server runs in
         * @description Starts `veritmo setup --no-browser --dir <folder>` on the machine of the server and answers `url`, its address with the token, to open in a new tab. The page lists what was installed and offers to add features, remove one or uninstall everything (what is the person's, such as projects and keys, stays unless they ask). The same page is reused while it stays open. Only for a request that comes from the machine of the server and not through a proxy: the page opens where the program is, so a client that is somewhere else (`403`) shows `install.command` of `GET /api/environment` instead. `409` when the folder holds no install made by `veritmo setup`.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The address of the page. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** @description `http://127.0.0.1:<port>/?t=<token>`: the token is the page's secret, do not log or share it. */
                            url: string;
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                /** @description The request does not come from the machine of the server (`forbidden`). */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
                409: components["responses"]["Conflict"];
                /** @description The page did not start (`internal_error`). */
                502: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/assist": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Writes a prompt in English with a local Ollama model (on CPU)
         * @description With `task: music` it writes the style (in English) and the lyrics (in the language of the description, with `[Verse]`/`[Chorus]` tags) of a song; with `instrumental: true` only the style. With `generator: heartmula` or `diffrhythm2` it also asks for the style tags (`tags`: 4 to 8 short English words, lowercase and comma-separated) and writes the section tags those engines read (`[intro]`, `[verse]`, `[chorus]`, `[bridge]`, `[outro]`, `[inst]`, `[solo]`, `[hook]`, `[break]`, `[end]`, lowercase; the ones they do not know are removed). With `task: tags` it writes only the tags from the style. With `task: lyrics-from-transcript` it arranges the transcription of a song (`text`, up to 8000 characters, one segment per line; it may be empty if the song has no lyrics and something is given in `hint`, `bpm`, `keyscale` or `picture`) into sections by line repetition and proposes a style and tags, **without inventing text**: if the model changes the words, the response returns the transcription as is under a single section tag and `unchanged_words: false`.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @enum {string} */
                        task: "image" | "motion" | "music" | "tags" | "lyrics-from-transcript";
                        /** @description Description of the scene or the song, in any language (up to 2000 characters). With `lyrics-from-transcript`, the transcription (up to 8000), which may be empty. */
                        text: string;
                        /**
                         * @description Only with `music` and `lyrics-from-transcript`: the track's generator (ace-step by default).
                         * @enum {string}
                         */
                        generator?: "ace-step" | "heartmula" | "diffrhythm2";
                        /** @description Only with `lyrics-from-transcript`: ISO 639-1 code of the lyrics. */
                        language?: string;
                        /** @description Only with `lyrics-from-transcript`: what the user knows about the song (up to 500 characters). */
                        hint?: string;
                        /** @description Only with `lyrics-from-transcript`: measured tempo (an estimate). */
                        bpm?: number;
                        /** @description Only with `lyrics-from-transcript`: measured key, for example `D minor`. */
                        keyscale?: string;
                        /** @description Only with `lyrics-from-transcript`: the description of a video's image (up to 2000 characters). */
                        picture?: string;
                        /** @description Only with `music`: write only the style, no lyrics. */
                        instrumental?: boolean;
                        /** @description Prompts of the house style (each field up to 2000 characters), put in the model's context as examples to follow and never to copy. A server that takes them lists `examples` in the `features` of `GET /api/music-motion/catalog`. */
                        examples?: {
                            prompt: string;
                            negative?: string;
                            tags?: string;
                        }[];
                        /** @description A model installed in Ollama (see `GET /api/assist/models`); empty or absent = the server's (`VERITMO_ASSIST_MODEL`, otherwise `qwen3:8b`). Nothing is downloaded. */
                        model?: string;
                        /** @description A provider that replaces the `assistant` routing for this call only (see `GET /api/routing`); if remote it requires consent (`consent_required`). */
                        provider?: string;
                    };
                };
            };
            responses: {
                /** @description Generated prompt. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** @description The prompt, or the model's answer as is with `music`. */
                            text?: string;
                            /** @description Only with `music`: the style, in English. */
                            caption?: string;
                            /** @description Only with `music`: the lyrics with section tags (empty if instrumental). */
                            lyrics?: string;
                            /** @description With `music` for heartmula or diffrhythm2, and with `lyrics-from-transcript` for them: the style tags, normalized. Absent if the model did not give them. */
                            tags?: string;
                            /** @description Only with `lyrics-from-transcript`: the lyrics have the transcription's words and nothing else. */
                            unchanged_words?: boolean;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
                /** @description The model refused to write the text (code `assist_refused`). The refusal comes from the model itself, not from the application: the message names the model and suggests choosing another. */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
                /** @description Ollama is not responding, the model is not installed or there is not enough memory. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/tts/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Listen to a narration with an installed voice (Piper, on CPU), without writing anything to the project */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description The text to read (up to 600 characters). */
                        text: string;
                        /** @description An installed voice, as scenes.yaml names it: `voices/<name>.onnx`. */
                        voice: string;
                        /** @description Speed, 0.1 to 4 (default 1), the same as the scene's `speed`. */
                        speed?: number;
                        /** @description Speaker of a voice that has several (see `speakers` in `GET /api/environment`); default 0. Out of range is `400`. */
                        speaker?: number;
                    };
                };
            };
            responses: {
                /** @description The audio. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "audio/wav": string;
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description The voice is not installed (or its `.onnx.json` is missing). */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Piper could not synthesize the text. */
                502: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/transcribe": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Transcribe a spoken sentence (Whisper, on the server and on CPU)
         * @description The body is the recording as the browser makes it (WebM/Opus, MP4/AAC, Ogg, WAV or MP3; ffmpeg detects the format), up to 5 MB and 60 seconds. It is read with `whisper-cli` on this machine and the recording lives in a temporary folder only during the call: it is not saved and its text does not go to the logs. Without `language` the language is detected. A recording with no words answers 200 with an empty `text`. Unlike a song's lyrics, it does not wait for runs (it only checks memory) and does not clean up repetitions. More than 5 MB or 60 seconds answers 413; an unreadable audio, 422; without `whisper-cli`, without a model, without ffmpeg or without memory, 503.
         */
        post: {
            parameters: {
                query?: {
                    /** @description ISO 639-1 code (es, en…). Without it, it is detected. */
                    language?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/octet-stream": string;
                };
            };
            responses: {
                /** @description The spoken text. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            text?: string;
                            language?: string;
                            language_detected?: boolean;
                            /** @description Seconds of the recording. */
                            duration?: number;
                            model?: string;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description The recording weighs more than 5 MB or lasts more than 60 seconds. */
                413: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                422: components["responses"]["Unprocessable"];
                /** @description whisper-cli, its model, ffmpeg or memory is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Took too long and was stopped. */
                504: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/assist/listen": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Listen to a song recorded with the microphone and say what kind it is
         * @description The body is the recording of a song playing, as the browser makes it (up to 10 MB and 60 seconds; at least 4). It measures the tempo and the key with its own estimator, measures how it sounds (timbre, bass, texture, dynamics, rhythm density and volume), reads a few words of the lyrics with `whisper-cli` and asks the assistant to describe the style and what it is about from all of that; if it does not know the genre it says so (`genre_unknown`) instead of inventing it. The lyrics heard are neither returned nor saved, and the recording lives in a temporary folder only during the call. `request` is the sentence to ask for an original song of that style. All figures are estimates; the tempo and the key are only given if they are reliable. It waits until no run is in progress, like the assistant. An unreadable or too short audio answers 422; without `whisper-cli`, model, ffmpeg, memory or assistant, 503.
         */
        post: {
            parameters: {
                query?: {
                    /** @description ISO 639-1 code of the lyrics. Without it, it is detected. */
                    language?: string;
                    /** @description `clap` adds what LAION-CLAP hears of the sound (its service has to be running: 503 with `error.reason` if not) and returns it in `heard`; `muq` does the same with MuQ-MuLan (503 with `no_service` or `no_weights` if it is not ready). */
                    method?: "whisper" | "clap" | "muq";
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/octet-stream": string;
                };
            };
            responses: {
                /** @description What was heard. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            seconds?: number;
                            language?: string;
                            /** @description Fewer than four words recognized: it may be instrumental or its voice could not be read; neither is claimed. */
                            no_words?: boolean;
                            /** @description How it sounds, in plain words, measured on the recording (timbre, bass, texture, dynamics, rhythm, volume). */
                            sound?: string[];
                            /** @description Labels that LAION-CLAP or MuQ-MuLan gave to the sound (with `method=clap` or `method=muq`). */
                            heard?: string[];
                            /** @description The assistant could not give a genre: the style only describes the sound. */
                            genre_unknown?: boolean;
                            bpm?: number;
                            bpm_confidence?: number;
                            keyscale?: string;
                            key_confidence?: number;
                            /** @description Genre, mood, instruments and voice, in English. */
                            style?: string;
                            /** @description What the lyrics are about, in their language; empty without words. */
                            theme?: string;
                            /** @description The sentence to ask for an original song of that style. */
                            request?: string;
                            warnings?: string[];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description A run is in progress. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description The recording weighs more than 10 MB or lasts more than 60 seconds. */
                413: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                422: components["responses"]["Unprocessable"];
                /** @description whisper-cli, its model, ffmpeg, memory or the assistant is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Took too long and was stopped. */
                504: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/assist/request": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Interpret a free-form request (what is asked for, title and the texts of that type) in a single call
         * @description Turns a written or dictated sentence, in any language, into what the generator needs: the type (`video`, `image`, `music` or `model3d`), a short title, the language and the texts of that type, written with the same assistant tasks (CPU, memory check, model refusal, remote provider with consent). An image carries `image_prompt`; a video, `image_prompt` and `motion_prompt` (without `image_prompt` if an image or a video is attached, which are the starting point); a song, `caption`, `lyrics` (empty if instrumental) and, with the `heartmula` or `diffrhythm2` generator, `tags`; a 3D model (`kind: model3d`), `model_prompt`, an English prompt of one object alone (the picture's background wording is added when the model is made). The type comes from `kind` (`kind_source: user`), from the model (`model`), from the attachment (`attachment`: an audio is music, an image or a video is video) or is `video` (`default`); the model never decides `model3d`: only the caller asks for it. If the type is known but a text cannot be written, the response carries the type and the title, that text empty and a warning in `warnings`; if the model refuses the request and there is no text at all, 422 `assist_refused`. An empty text or one of more than 2000 characters, an unknown `kind` or a language that is not an ISO code answer 400; while a run is queued or active, 409; without Ollama, without the model or without memory, 503.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description The request (up to 2000 characters). */
                        text: string;
                        /** @description ISO 639-1 code of the request, if known. */
                        language?: string;
                        /**
                         * @description Sets the type; the model does not decide it (and never decides `model3d`).
                         * @enum {string}
                         */
                        kind?: "video" | "image" | "music" | "model3d";
                        /** @description Music generator (ace-step, heartmula, diffrhythm2) for the tags and the sections. */
                        generator?: string;
                        /** @description With `music`: the song's duration in seconds; sets the structure of the lyrics (up to 75 s short, more than 150 s long, otherwise normal). */
                        seconds?: number;
                        /** @description With `music`: sets whether the song has vocals when the caller already knows (another suggestion for the same card); without it the request model reads it. */
                        instrumental?: boolean;
                        attachments?: {
                            image?: boolean;
                            video?: boolean;
                            audio?: boolean;
                        };
                        model?: string;
                        provider?: string;
                    };
                };
            };
            responses: {
                /** @description What was understood. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** @enum {string} */
                            kind?: "video" | "image" | "music" | "model3d";
                            /** @enum {string} */
                            kind_source?: "user" | "model" | "attachment" | "default";
                            title?: string;
                            language?: string;
                            image_prompt?: string;
                            motion_prompt?: string;
                            /** @description Only for `kind: model3d`: an English prompt of one object alone. */
                            model_prompt?: string;
                            caption?: string;
                            lyrics?: string;
                            tags?: string;
                            instrumental?: boolean;
                            /** @description Duration the request names, or 0. */
                            seconds?: number;
                            warnings?: string[];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
                /** @description The model refused the request (`assist_refused`). */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Ollama is not responding, the model is missing or there is not enough memory. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/assist/svg": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Write an SVG drawing from a description
         * @description Writes one SVG document from a description, in any language, with the assistant's guards: the routing of the task (and the consent for a remote provider), the wait for a run in progress, the memory rule, CPU only for a local model, and the model's own refusal. The prompt asks for a single `<svg>` with a `viewBox`, shapes and groups with an `id` on every element worth selecting, fills and strokes as attributes (no `<style>`, gradients, filters or `<text>`), at most 40 elements. What comes back is checked cheaply: it must parse as XML, its root must be `<svg>`, it must have a `viewBox` and it must hold no `<script>`, `<foreignObject>`, event attribute (`onclick`…) or reference to anything outside the document; otherwise `422` `validation_failed` says which. A model that declines is `422` `assist_refused`. An empty text, or one of more than 2000 characters, answers 400; while a run is queued or active, 409; without Ollama, without the model or without memory, 503. It takes as long as any assistant call (tens of seconds to minutes on the CPU). A server that has this operation lists `svg` in the `features` of `GET /api/music-motion/catalog`; a client checks that before offering it.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description What to draw (up to 2000 characters). */
                        text: string;
                        /** @description An installed model (see `GET /api/assist/models`); without it, the usual routing. */
                        model?: string;
                        provider?: string;
                    };
                };
            };
            responses: {
                /** @description The drawing. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** @description The SVG document, from `<svg` to `</svg>`. */
                            svg: string;
                            /** @description The model that was asked for, when the request named one. */
                            model?: string;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
                /** @description The model refused (`assist_refused`) or its answer is not a usable SVG (`validation_failed`). */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Ollama is not responding, the model is missing or there is not enough memory. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/assist/plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Plan a whole animated video from one sentence
         * @description Turns one sentence, in any language, into the plan of a music video: the song's brief (`title`, `caption`, `lyrics`, `tags`, `instrumental`, `seconds`, written by the music task for the given `generator`), the animation's choices (`style`, `level`, `fps`, `mode` and a one-sentence `concept`, each one a value the catalog offers) and the parts worth having, checked against the catalog (`exists`; a part that is not in it carries the `request` that asks for its draft). `animation.prompt` is the sentence itself. It has the guards of the other assistant calls: routing and consent for a remote provider, the wait for a run in progress (`409`), the memory rule, CPU only for a local model and the model's own refusal. A field the model cannot fill, or fills with a value the catalog does not offer, comes empty with an entry in `warnings`; a refusal with nothing written is `422` `assist_refused`. It makes two assistant calls (tens of seconds to minutes on the CPU). A server that has it lists `plan` in the `features` of `GET /api/music-motion/catalog`; a client checks that before using it.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description The sentence (up to 2000 characters). */
                        text: string;
                        /** @description The song's generator (`ace-step`, `heartmula`, `diffrhythm2`); it shapes the lyrics and the tags. */
                        generator?: string;
                        /** @description ISO 639-1 code of the sentence, when the caller knows it. */
                        language?: string;
                        /** @description The length of the song, when the person already chose it: it is used as is and there is no warning about the length. */
                        seconds?: number;
                        /** @description Prompts of the house style (each field up to 2000 characters), put in the model's context as examples to follow and never to copy. A server that takes them lists `examples` in the `features` of `GET /api/music-motion/catalog`. */
                        examples?: {
                            prompt: string;
                            negative?: string;
                            tags?: string;
                        }[];
                        /** @description An installed model (see `GET /api/assist/models`); without it, the usual routing. */
                        model?: string;
                        /** @description A saved provider that replaces the routing for this call only; a remote one needs consent (`consent_required`). */
                        provider?: string;
                    };
                };
            };
            responses: {
                /** @description The plan. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            song: {
                                title?: string;
                                caption?: string;
                                /** @description Empty when instrumental. */
                                lyrics?: string;
                                tags?: string;
                                instrumental?: boolean;
                                /** @description 0 or absent when the sentence names no length (with a warning). */
                                seconds?: number;
                            };
                            animation: {
                                /** @description A value of `styles` in the catalog; empty with a warning when not. */
                                style?: string;
                                level?: string;
                                fps?: number;
                                mode?: string;
                                concept?: string;
                                /** @description The sentence, to use as the person's direction for the piece and its proposals. */
                                prompt?: string;
                                /** @description Where the video happens and what it looks like, one line in English (at most 300 characters); empty with a warning when the model gave none. */
                                world?: string;
                                /** @description What carries the video: one of `type carries the argument`, `a character does the work`, `one object across the song`, `life before and after`, `a number lands`, `the result first`, `a question the song answers`. A missing or unknown one of the model becomes `type carries the argument` and `note` says so. */
                                device?: string;
                                /** @description What the first two seconds show, one line in English (at most 300 characters); empty with a warning when the model gave none. */
                                hook?: string;
                                /** @description Present when the device was replaced because the model gave none or one that is not offered. */
                                note?: string;
                            };
                            /** @description At most 6. */
                            parts: {
                                name: string;
                                exists: boolean;
                                /** @description Only when it does not exist: the sentence for `POST /api/music-motion/part-drafts`. */
                                request?: string;
                            }[];
                            warnings: string[];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
                /** @description The model refused (`assist_refused`). */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Ollama is not responding, the model is missing or there is not enough memory. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/assist/dataset": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Write a dataset of several entries from one sentence
         * @description Turns one sentence, in any language, into a dataset in the tuple shape `POST /api/import/preview` reads: a storyboard (`mode: video`: each entry is a scene with its `Dialogue:`, `Motion:` and picture line), animated graphics (`motion`: an entry names a part of the catalog with `Part:` and `Param` lines, checked against it, or describes a graphic with `Graphic:`) or songs (`music`: each entry is a track with its style, `Lyrics:` unless instrumental and `Tags:` in the `generator`'s vocabulary; at most 6 tracks, each one more model call) or 3D models (`models3d`: each entry is the prompt of **one object alone**, with `Engine:`, `Detail:` or `Variants:` only when the request asks for them; an entry that describes a scene or people is written again once as one object and left out with a warning if it still does; `picture` and `project` are `400` for this mode; the `examples` are the presets of the kind `model3d` the caller sends). At most 12 entries. With `picture: "blender"` (mode `video` or `motion`) every scene or graphic is a 3D scene (in mode `motion` each entry is a line that says what is built and a `Duration:`, with the `Blender:` line the server writes; no `Part:`, `Graphic:` or `Param`): the server writes the description of each with the writer and the checks of `POST /api/projects/{id}/blender/descriptions` (the model of the `motion_graphics` task, up to 3 attempts), gives the entry a `Blender: <id>.scene.json` line instead of `Motion:`, `Negative:` and `Variants:`, and answers the descriptions in `descriptions`; at most 6 scenes per call, the rest left out with a warning, and a scene whose description does not pass is left out with a warning (`422` only when none is usable). The lines the request fixes are written by the server, not left to the model: `negative` becomes the `Negative:` line and `images.variants` the `Variants:` line of every scene, and `look` ends the picture line of every scene. Every entry is checked with the import's own mapping before it is returned; one that fails (a repeated id is renamed, a scene with no picture line, a part that is not in the catalog) is left out with an entry in `warnings`, so what comes back previews. It has the guards of `POST /api/assist/plan`: routing and consent for a remote provider, the wait for a run in progress (`409`), the memory rule, CPU only for a local model and the model's refusal (`422` `assist_refused`); nothing usable written is `422` `validation_failed`. A server that has it lists `dataset` in the `features` of `GET /api/music-motion/catalog`, and `blender` when it writes 3D scenes.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @enum {string} */
                        mode: "video" | "motion" | "music" | "models3d";
                        /** @description The sentence (up to 2000 characters). */
                        text: string;
                        /** @description ISO 639-1 code of the sentence, and of the narration. */
                        language?: string;
                        /** @description The video generator the scenes are for (video mode). */
                        engine?: string;
                        /** @description Written as the shared `Negative:` line of every scene (video mode). */
                        negative?: string;
                        /** @description A phrase of style that ends the picture line of every scene (video mode). */
                        look?: string;
                        images?: {
                            /** @description Written as `Variants:` in every scene (video mode). */
                            variants?: number;
                        };
                        /** @description The music generator whose tag vocabulary the tracks use (music mode). */
                        generator?: string;
                        /**
                         * @description `blender` makes every scene of a storyboard (`video`) or every graphic (`motion`) a 3D scene (`400` with `music`). The server must list `blender` in the `features` of the catalog.
                         * @enum {string}
                         */
                        picture?: "blender";
                        /** @description With `picture: blender`, an existing project (`404` otherwise) whose design, tempo and frame the descriptions are written for. Without it: no design, keys in seconds and a 16:9 frame. */
                        project?: string;
                        /** @description Prompts of the house style (each field up to 2000 characters), put in the model's context as examples to follow and never to copy. A server that takes them lists `examples` in the `features` of `GET /api/music-motion/catalog`. */
                        examples?: {
                            prompt: string;
                            negative?: string;
                            tags?: string;
                        }[];
                        /** @description An installed model (see `GET /api/assist/models`); without it, the usual routing. */
                        model?: string;
                        /** @description A saved provider that replaces the routing for this call only; a remote one needs consent (`consent_required`). */
                        provider?: string;
                    };
                };
            };
            responses: {
                /** @description The dataset. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** @description `[id, title, lora_info, text]` tuples (`lora_info` is empty): send them, as JSON, as the `content` of `POST /api/import/preview` with the same `mode`. */
                            entries: string[][];
                            mode: string;
                            warnings: string[];
                            /** @description With `picture: blender`: the description of every 3D scene by file name (`<id>.scene.json`), to send as `descriptions` of `POST /api/import/preview` and `/confirm` with the entries. */
                            descriptions?: {
                                [key: string]: {
                                    [key: string]: unknown;
                                };
                            };
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                /** @description The model refused (`assist_refused`) or nothing usable was written (`validation_failed`). */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Ollama is not responding, the model is missing or there is not enough memory. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/prompts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Search the prompt presets
         * @description Prompts of a house style that people pick from and that the assistant receives as examples, kept in the database. `q` matches title, prompt and tags (case-insensitive) and, unless `sort` is given, sorts the best match first (the title weighs more than a tag, a tag more than the prompt); `tags` lists tags that must all be present; the rest is by date, newest first. A censored server does not list the presets marked `nsfw`. The list is always a page: 50 presets unless `limit` says otherwise (at most 200), `offset` skips presets, and when a page parameter is sent `X-Total-Count` and `Link` say how many there are in all and where the other pages are. Presets written by the command `veritmo prompts fetch` (public datasets whose licence it reads from their card) are listed without a restart.
         */
        get: {
            parameters: {
                query?: {
                    kind?: "image" | "video" | "motion" | "music" | "animation" | "model3d";
                    q?: string;
                    /** @description Comma-separated. */
                    tags?: string;
                    /** @description A larger value is 200. */
                    limit?: number;
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description `title` or `created_at`; a `-` before it reverses the order. Without it: the best match first with `q`, else the newest first. */
                    sort?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The presets and how many matched. With a page parameter the headers `X-Total-Count` and `Link` say how many there are and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            items: components["schemas"]["PromptPreset"][];
                            total: number;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /**
         * Save a preset of the person's own
         * @description Created with `own: true` and `source: "user"`; `kind` and `prompt` (up to 2000 characters) are required.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @enum {string} */
                        kind: "image" | "video" | "motion" | "music" | "animation" | "model3d";
                        title?: string;
                        prompt: string;
                        negative?: string;
                        tags?: string[];
                        engine?: string;
                        language?: string;
                        nsfw?: boolean;
                    };
                };
            };
            responses: {
                /** @description The preset. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PromptPreset"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/prompts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One preset */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The preset. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PromptPreset"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        /**
         * Change a preset of the person's own
         * @description Replaces the fields of a preset with `own: true`, with the validation a new preset passes (`prompt` up to 2000 characters, `title` up to 200, up to 20 tags); its id, origin and date stay. `kind` may be left out or repeated, not changed. A preset that is not the person's own (`own: false`) is `403` and stays as it was.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @enum {string} */
                        kind?: "image" | "video" | "motion" | "music" | "animation" | "model3d";
                        title?: string;
                        prompt: string;
                        negative?: string;
                        tags?: string[];
                        engine?: string;
                        language?: string;
                        nsfw?: boolean;
                    };
                };
            };
            responses: {
                /** @description The preset after the change. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PromptPreset"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description A bundled preset is read-only (`forbidden`). */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                404: components["responses"]["NotFound"];
            };
        };
        post?: never;
        /** Delete a preset of the person's own */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                /** @description A bundled preset is read-only (`forbidden`). */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                404: components["responses"]["NotFound"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/prompts/import": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Import a bundle of presets
         * @description A bundle is `{format: "prompt-presets", version: 1, items: [...]}` (at most 20000 items, 32 MiB). An item with the same `kind`, `source` and `source_id` as one already kept counts in `already`; one without `source` or `licence`, with an invalid `kind`, an empty prompt or one over 2000 characters is in `refused` with its `index` and the `reason`, and the rest is still added (as bundled, read-only presets).
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @enum {string} */
                        format: "prompt-presets";
                        /** @enum {integer} */
                        version: 1;
                        items: components["schemas"]["PromptPreset"][];
                    };
                };
            };
            responses: {
                /** @description What was done with the bundle. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            added: number;
                            already: number;
                            refused: {
                                index?: number;
                                reason?: string;
                            }[];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/assist/models": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Chat models installed in Ollama that the assistant can use
         * @description Excludes embedding and reranking models. `fits` says whether the model passes the assistant's memory rule (its size times 1.3 plus 4 GiB) with the memory free right now (always `true` if it cannot be read). `default` is the model used when a request names none.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Installed models, from smallest to largest. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            default?: string;
                            models?: {
                                name?: string;
                                /** Format: int64 */
                                size_bytes?: number;
                                fits?: boolean;
                                /** @description Present and true when the assistant device is `cpu` and the model is 10 GiB or more: it would write about 20 times slower than on the GPUs. The routing dialog warns, and the device can be changed (`assistant_device`). */
                                slow_on_cpu?: boolean;
                            }[];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                /** @description Ollama is not responding. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/assist/placement": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Where the local model runs and who holds the GPUs
         * @description Reads Ollama's `/api/ps`. `placed` is where the assistant's model landed on its last call (`GPU`, `GPU and CPU` or `CPU`; empty before the first call), `notice` is set when that is not where it was wanted (the GPUs were chosen and the model is on the CPU or split) and `reload` says the person can put it right with `POST /api/assist/placement/reload`. `loaded` are the models in memory; `pinned` are the ones of other programs that hold video memory and that Ollama keeps loaded for ever (`keep_alive -1`). It only reads: nothing is unloaded.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The placement. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AssistPlacement"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                /** @description Ollama is not responding. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/assist/placement/reload": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Put the local model on the GPUs again
         * @description The click of the person: it drops the assistant's model, and only the models of other programs named in `free` (they must be loaded now, by their exact name), waits its turn in the GPU lease (it never cuts a render), loads the model on the GPUs and answers where it landed. A model that is not named is never unloaded. `503` names who holds the GPUs when they are still busy (the pinned models are named in the message).
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        /** @description Names of loaded models of other programs to unload first (from `pinned` of the placement). */
                        free?: string[];
                    };
                };
            };
            responses: {
                /** @description The placement after the reload. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["AssistPlacement"];
                    };
                };
                /** @description Invalid body, or a name in `free` that is not loaded or is the assistant's own. */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                /** @description The GPUs are busy (the message says who holds them) */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/assist/music-tags": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * HeartMuLa style tag vocabulary, by category
         * @description The tags among which the assistant chooses for HeartMuLa and against which the server checks its answer, so that a client can offer the same ones.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Categories (genre, mood, instrument, tempo, voice, era and production) with their tags, and the ten popular combinations. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            categories?: {
                                id?: string;
                                tags?: string[];
                            }[];
                            /** @description The popular tag combinations. */
                            combos?: {
                                id?: string;
                                name?: string;
                                tags?: string[];
                            }[];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/install": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * What is installed in the folder the server runs in
         * @description What the install record of the server's folder holds, in the groups `programs` (engines and libraries), `models` and `data` (what the person owns in the folder: never what was there before the first install), with the size of each. `installed` is `false` (and `groups` empty) when the server does not run from an install made by `veritmo setup`; `mode` is then `docker` when the folder is a Compose stack, which is not removed from here.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The installation. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Installation"];
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/install/uninstall/plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * What a removal would do
         * @description The plan of removing everything (`all`), only the models (`keep-programs`: programs, libraries and the person's data stay) or the items in `keys` (`custom`). It writes nothing. `plan_id` names exactly this plan: the removal takes it back. `409` when the folder has no install record (`no-record`), is a Docker install (`unsupported`) or has no model to remove with `keep-programs` (`nothing-to-remove`).
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["UninstallRequest"];
                };
            };
            responses: {
                /** @description The plan. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["UninstallPlan"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description `no-record`, `unsupported` or `nothing-to-remove`. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/install/uninstall": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Removes what the confirmed plan says
         * @description Takes the body of the plan plus its `plan_id` (and `confirm_text` when `with_data` is true) and does exactly that plan. Models only are removed here and answered `200`. Anything that touches a program, or everything, answers `202`: the server stops once it has answered and a helper started apart removes it and writes `result_file`; when it ends, the helper answers `GET /api/install/uninstall/result` (the JSON of `result_file`) on the address the server had, for a few minutes, so a page that stayed open can say it is done. `409` with `plan-changed` (the new plan comes in `plan`) when what the folder holds is not what the plan said, `busy` when a run is going on or `veritmo setup` is installing in the folder, `no-record`, `unsupported` or `nothing-to-remove`. `400` with `confirm_required` when `with_data` has no right `confirm_text`.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["UninstallRequest"];
                };
            };
            responses: {
                /** @description Done, and the server goes on (only models were removed). */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["UninstallDone"];
                    };
                };
                /** @description Scheduled; the server stops after this answer and a helper removes. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["UninstallScheduled"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description `plan-changed`, `busy`, `no-record`, `unsupported` or `nothing-to-remove`. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/install/uninstall/result": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * What a removal that stopped the server did (answered by its helper)
         * @description Not answered by the server: after a removal that stops it, the helper that removes answers here, on the address the server had, once it has ended and for a few minutes (until a few seconds after it was read). Before that nothing answers, so a page that stayed open asks until it does. It is the JSON of `result_file`; `error` is there when the removal failed.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description What the removal did. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            at: string;
                            dir?: string;
                            mode?: string;
                            removed_files: number;
                            freed_bytes: number;
                            kept: {
                                path?: string;
                                why?: string;
                            }[];
                            error?: string;
                        };
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Server settings
         * @description Six blocks: `ollama`, `heartmula`, `diffrhythm2`, `remote`, `browser` and `motion_model`. `ollama.host` is the address in use and `source` where it comes from: `setting` (saved here), `env` (`OLLAMA_HOST`) or `default` (`http://127.0.0.1:11434`). `remote` is `true` when the address is not this machine (neither `localhost`, nor `127.0.0.0/8`, nor `::1`): what the assistant, «describe a reference» and the quality review send to Ollama then leaves this computer. `saved` is the saved value, or empty.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Settings in use. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SettingsResponse"];
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        /**
         * Saves or removes the Ollama address
         * @description It is saved in `~/.config/veritmo/settings.json` (permissions 600) and applies from the next request, without restarting. Priority: saved setting, `OLLAMA_HOST`, default value. Only `http` or `https` addresses are accepted (or without a scheme: `http`), with a host, no user or password, no path, query or fragment, and up to 200 characters. An empty value removes the setting.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description Address, like `192.168.1.50:11434`; empty = remove the setting. */
                        ollama_host?: string;
                        /** @description Host names (models.example.org, no scheme or path) the models of an opened file may be downloaded from, besides huggingface.co, civitai.com and github.com; replaces the list, `[]` removes it. `400` for anything that is not a host name. */
                        import_hosts?: string[];
                        /**
                         * @description How much of its recipe each picture and clip made from now on carries; empty = remove the setting (`full`). `400` for another value.
                         * @enum {string}
                         */
                        metadata?: "full" | "dataset" | "basic" | "none" | "";
                        /**
                         * @description How HeartMuLa runs on this machine; empty = remove the setting (the .NET service). `422` for another value, and for `docker` when Docker does not answer (`reason: no_docker`); `409` while a run is making songs with it or it is starting. What runs on the old backend is stopped; it takes effect without a restart.
                         * @enum {string}
                         */
                        heartmula_backend?: "dotnet" | "docker" | "";
                        /**
                         * @description The same for DiffRhythm2.
                         * @enum {string}
                         */
                        diffrhythm2_backend?: "dotnet" | "docker" | "";
                        /**
                         * @description How the 3D generator runs on this machine, for both engines: `dotnet` (`triposr-service` and `stablefast3d-service`, published by `scripts/get-services.sh --only triposr,stable-fast-3d`, the default) or `docker` (the container of `docker/model3d`, the fallback); empty = remove the setting. `422` for another value, and for `docker` when Docker does not answer (`reason: no_docker`); `409` when the server uses a service elsewhere (`MODEL3D_HOST`) and while a run is making 3D models (a generation or a `models3d` project: wait for it or cancel it). What runs on the old backend is stopped; it takes effect without a restart.
                         * @enum {string}
                         */
                        model3d_backend?: "dotnet" | "docker" | "";
                        music_motion?: {
                            /** @description Grade every part draft of music motion with the vision model of the `check` task. */
                            review_drafts?: boolean;
                        };
                    };
                };
            };
            responses: {
                /** @description Settings in use after the change. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["SettingsResponse"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/settings/ollama/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Tests the connection to an Ollama
         * @description Asks Ollama for its version and its models (and which of them read images) in 5 seconds at most, without following redirects, with a cap of 4 MiB and 200 models. It sends nothing from the user and saves nothing. An address where nobody answers is a normal response (`ok: false` with the reason), not an HTTP error. It applies the same validation as saving.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        /** @description Address to test; by default, the one in use. */
                        host?: string;
                    };
                };
            };
            responses: {
                /** @description Test result. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            ok?: boolean;
                            host?: string;
                            remote?: boolean;
                            version?: string;
                            models?: {
                                name?: string;
                                vision?: boolean;
                            }[];
                            error?: string;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/settings/database": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Where the run history is stored
         * @description `saved` is what is stored and `active` what this server started with: the engine is read only once, at startup, so changing it requires a restart (`restart_required`). Nothing saved means the `VERITMO_DB_*` variables of the environment if they describe a MySQL or Postgres, else the SQLite file (`source` says which); what is saved always wins. It never returns the password (`password_set`). `server_name` is what this server is called in a shared history and `servers` the names that already have runs in it.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The database. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DatabaseSettings"];
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        /**
         * Saves where the history is stored
         * @description `driver` is `sqlite` (the file, the default), `mysql` or `postgres`; with a server, `host`, `name` and `user` are needed (`port` defaults to the engine's). An omitted `password` keeps the saved one if the rest names the same server. It does not connect (see `/test`) and is applied on restart. `server_name` sets this server's name.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["DatabaseRequest"];
                };
            };
            responses: {
                /** @description What was saved. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DatabaseSettings"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/settings/database/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Tests the connection to a database
         * @description Opens the connection with what the form says (the saved password if omitted) and asks for its version. It creates or changes nothing. A database where nobody answers is a normal response (`ok: false` with the error), not an HTTP error. `empty` says that it does not yet have the history tables (they are created on startup with it).
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["DatabaseRequest"];
                };
            };
            responses: {
                /** @description Test result. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            ok?: boolean;
                            version?: string;
                            empty?: boolean;
                            error?: string;
                        };
                    };
                };
                /** @description The data is not a database, or it is SQLite, which has nothing to test. */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/settings/database/copy": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Copies the data of the SQLite file to the saved database
         * @description Creates the tables if missing and copies the run history (runs, events, samples, reviews, findings and calibration) and every other table of the data layer from the file; rows that are already there (by id) are left as they are, so it can be repeated, and everything is done in one transaction. The rows in the file belong to this server. It will keep using the file until restart. `409` without a saved MySQL or Postgres database, if this server already stores the history in it or while a run is queued or running; `502` if the copy fails.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description How many rows were copied from each table. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            /** @description How many rows each table received. */
                            copied?: {
                                [key: string]: number;
                            };
                            /** @description How many rows of each table were already in the saved database and were left as they are. */
                            existing?: {
                                [key: string]: number;
                            };
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                /** @description There is no saved database, it is already in use or a run is active. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description The copy failed and nothing was changed. */
                502: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/data/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The state of the data of the server
         * @description The engine the data lives in (`sqlite`, `mysql` or `postgres`), the migrations of the schema the database has applied and the ones it has not, how many rows each table has, the record of each import of the state that was kept in files and, per entity, the state files left behind on disk (how many and how many bytes).
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The status. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DataStatus"];
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/data/import": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Imports the state kept in files into the database
         * @description Without `entity` it runs the import of every entity that has not been imported (or whose import did not end well), in the order their dependencies ask for. With `entity` it runs that one again, whatever its state. Each entity is imported in one transaction: files that have no row become rows, rows that exist are never changed and no file is touched. A file that cannot be read is skipped and named in the record. `404` for an entity that does not exist (the answer names the ones that do) and `409` while another import runs.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["DataImportRequest"];
                };
            };
            responses: {
                /** @description The record of each import that ran (empty when there was nothing to import). */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DataImportAnswer"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description There is no such entity to import. */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Another import is running. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/data/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Downloads the data as a .zip
         * @description One `<table>.jsonl` per table (a JSON object per line, by column name) and a `manifest.json` with the migrations applied, the engine and the date. It holds no secret and no media. It can be restored into an empty database of any engine with `veritmo data restore`.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The export. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/zip": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/data/legacy/clean": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Deletes the state files left behind by entities already imported
         * @description Deletes the state files of the entities named, one by one, and only those the importer lists: never media, a bootstrap file or a secret, and never a folder. It refuses (`409`, deleting nothing of any entity) one whose import has not ended well or skipped a file, and `404` names an unknown one. Nothing is ever deleted without this call.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["DataCleanRequest"];
                };
            };
            responses: {
                /** @description What was deleted from each entity. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["DataCleanAnswer"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description There is no such entity. */
                404: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description The import of an entity has not ended well or skipped files; nothing was deleted. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/metrics": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * This server's state in the Prometheus text format
         * @description Everything is computed on request and speaks only of this server (in a shared history, each one counts its own runs). It never names a project in a label, so one hidden by the content mode is not given away. Families: `veritmo_info`, `_uptime_seconds`, `_database_up`, `_runs{state,client,kind}`, `_run_duration_seconds{client,kind}` (histogram of the last 1000 successful runs; `kind` is `video`, `edit` or `project` and `client` the dashboard that requested the run, `embedded` for normal projects; only the 20 clients with the most runs are named and the rest are summed under `other`), `_memory_{used,total,available}_bytes`, `_disk_free_bytes{folder}`, `_gpu_{memory_used,memory_total}_bytes`, `_gpu_utilization_ratio`, `_gpu_temperature_celsius`, `_gpu_power_watts` (per card, absent if there is no `nvidia-smi`), `_music_service_running{service}` and `_music_service_starting{service}`. It requires the same token as the rest of `/api`: in Prometheus, `metrics_path: /api/metrics` and `authorization: { credentials_file: ... }`.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The metrics, version 0.0.4 of the exposition format. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/plain": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/settings/monitoring": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The saved monitoring tools
         * @description Grafana, Prometheus, Loki and Redis, in that order, with their address and user. It never returns the password (`secret_set`). The server depends on none of them: it only stores what it is told and looks at them when asked.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The tools. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MonitoringTools"];
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/settings/monitoring/{tool}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Saves a tool's address
         * @description `tool` is `grafana`, `prometheus`, `loki` or `redis`. The address is `host[:port]` or an http(s) URL (the default port is the tool's: 3000, 9090, 3100, 6379; for Redis, only `host[:port]`). With `user` the calls carry Basic authentication; without `user`, `secret` is a token sent as Bearer (for Redis, the password). An omitted `secret` keeps the saved one if the address and the user are the same. An empty address removes the tool. It does not connect (see `/test`).
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    tool: "grafana" | "prometheus" | "loki" | "redis";
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["MonitoringRequest"];
                };
            };
            responses: {
                /** @description The saved tools. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MonitoringTools"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/settings/monitoring/{tool}/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Tests a monitoring tool
         * @description Asks about its health and, with user and password, about something that needs them: Grafana `/api/health` and `/api/org`, Prometheus `/-/healthy` and its version, Loki `/ready` and its version, Redis `PING`. It writes nothing anywhere and saves nothing. Without a body it tests what is saved. A tool that is switched off is a normal response (`ok: false` with the error), not an HTTP error.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    tool: "grafana" | "prometheus" | "loki" | "redis";
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["MonitoringRequest"];
                };
            };
            responses: {
                /** @description Test result. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            ok?: boolean;
                            version?: string;
                            /** @description A user and password were given and the tool accepted them (or not). */
                            authenticated?: boolean;
                            error?: string;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/settings/heartmula/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Tests the connection to a HeartMuLa service
         * @description Asks only `GET /health` of the service (given address or the saved one, with its password or the given one). It sends no lyrics or tags and saves nothing. An address where nobody answers is a normal response (`ok: false` with the reason), not an HTTP error.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        /** @description Address to test; by default, the saved one. */
                        host?: string;
                        /** @description Password to use; by default, the saved one (or none if another address is given). */
                        token?: string;
                    };
                };
            };
            responses: {
                /** @description Test result. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            ok?: boolean;
                            host?: string;
                            remote?: boolean;
                            version?: string;
                            gpu?: string;
                            free_mb?: number;
                            /** @description unreachable or key_rejected. */
                            reason?: string;
                            error?: string;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/settings/diffrhythm2/test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Tests the connection to a DiffRhythm2 service
         * @description Asks only `GET /health` of the service (given address or the saved one, with its password or the given one). It sends no lyrics or style and saves nothing. An address where nobody answers is a normal response (`ok: false` with the reason), not an HTTP error.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        /** @description Address to test; by default, the saved one. */
                        host?: string;
                        /** @description Password to use; by default, the saved one (or none if another address is given). */
                        token?: string;
                    };
                };
            };
            responses: {
                /** @description Test result. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            ok?: boolean;
                            host?: string;
                            remote?: boolean;
                            version?: string;
                            gpu?: string;
                            free_mb?: number;
                            /** @description unreachable or key_rejected. */
                            reason?: string;
                            error?: string;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music/engines": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Optional music generators and whether they can be used now
         * @description `heartmula`, `diffrhythm2` and `clap` (LAION-CLAP, which does not generate music: it only hears the sound of an audio and is started and stopped the same way): each one available if there is an external service configured that answers, or a possible local service (installed with `scripts/get-services.sh`, with dotnet, installed weights and a GPU with free memory). It starts no service; the response is cached for 30 s. If it is not available, `reason` says why (`no_service`, `no_weights`, `no_gpu`, `unreachable`, `no_consent`, `key_rejected`, `not_running`). The services are started and stopped by the user (`/start`, `/stop`); with one stopped the reason is `not_running` and `container` says the state. `?stats=1` also asks for the memory each one uses (uncached).
         */
        get: {
            parameters: {
                query?: {
                    stats?: "1";
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Availability of each generator. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            engines?: {
                                [key: string]: components["schemas"]["EngineAvailability"];
                            };
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music/engines/{engine}/start": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Start a generator's service (or an auxiliary one: LAION-CLAP, video vision, lip sync)
         * @description Starts the `heartmula` or `diffrhythm2` service, or an auxiliary one that is not a generator: `clap` (LAION-CLAP, which only serves to hear the sound of an audio), `videovision` (what the video-editing tools see in a clip) or `musetalk` (the experimental lip sync), on the requested GPU (by default the one with the most free memory) and waits in the background for the service to say `ready`; the state is queried with `GET /api/music/engines`. The service stays up until it is stopped: neither a run nor the server shutdown stops it.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    engine: "heartmula" | "diffrhythm2" | "clap" | "videovision" | "musetalk";
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        /** @description CUDA index of the card. */
                        gpu?: number;
                    };
                };
            };
            responses: {
                /** @description Starting. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            container?: components["schemas"]["ContainerState"];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                /** @description Cannot be started (`validation_failed` with `reason`); no service, weights or GPU installed. */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music/engines/{engine}/stop": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Stop a generator's service (or an auxiliary one: LAION-CLAP, video vision, lip sync)
         * @description Stops the `heartmula`, `diffrhythm2`, `clap`, `videovision` or `musetalk` service. 409 if an active music run uses that generator.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    engine: "heartmula" | "diffrhythm2" | "clap" | "videovision" | "musetalk";
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Stopped. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            container?: components["schemas"]["ContainerState"];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music/engines/{engine}/install": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Plan or start the install of what a generator lacks
         * @description For `heartmula` and `diffrhythm2` (LAION-CLAP has no container: `404`). Three parts exist: `service` (the .NET service, `scripts/get-services.sh`), `image` (the Docker image, `docker build` of `docker/<engine>`) and `weights` (the catalog download of the weights; DiffRhythm2's with the `docker` backend is `fetch.py` of its own image, which needs no .NET). Nothing in the request names a program, an image or a path. **Without `confirm`** it answers the plan (`200`): only what is missing, its size (approximate), the licences the person accepts by confirming (the weights of DiffRhythm2 include a non-commercial one) and the disk each place needs against what it has free. It changes nothing. **With `confirm: true`** it starts a job (`202`) that runs the parts in order (service, image, weights), follows at `/api/music/installs/{id}`, and can be cancelled. Repeating an install that failed half way does only what is still missing. `409` while the generator runs, starts or a run uses it, while another install runs, and when nothing is missing. `422` when the disk lacks the space (`reason: no_disk`, with how much), when Docker cannot be used (`no_docker`; Docker itself is not installed by this) or for a part that does not exist for the backend.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    engine: "heartmula" | "diffrhythm2";
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        /**
                         * @description Which way of running it to install for; by default the one saved for the generator.
                         * @enum {string}
                         */
                        backend?: "dotnet" | "docker";
                        /** @description Only these (`service` for dotnet, `image` for docker, `weights` for both); by default everything that is missing. */
                        parts?: ("service" | "image" | "weights")[];
                        /** @description The person read the plan, including the licences: start the job. */
                        confirm?: boolean;
                    };
                };
            };
            responses: {
                /** @description The plan (no `confirm`). */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicInstallPlan"];
                    };
                };
                /** @description The job that was started (`confirm: true`). */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            install: components["schemas"]["MusicInstall"];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music/installs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The installs of music generators, newest first
         * @description The last 20 of this server; one runs at a time.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The installs. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            installs: components["schemas"]["MusicInstall"][];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music/installs/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One install of a music generator */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The install. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            install: components["schemas"]["MusicInstall"];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music/installs/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cancel an install
         * @description Stops the program that runs (or the weights download) and the parts that come after; one that ended is left as it is.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The install after the cancel. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            install: components["schemas"]["MusicInstall"];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music/installs/{id}/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Live progress of an install (SSE)
         * @description For `EventSource`, not for a one-off request. It replays what happened and follows the job until it ends. Events `state` (the whole `MusicInstall`),
         *     `log` (`{line}`: the output of the program that runs) and `stream-end`. With a token use `?ticket=`.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Ticket from `POST /api/auth/ticket`, for clients that cannot send headers. */
                    ticket?: components["parameters"]["Ticket"];
                };
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Event stream. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/event-stream": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/providers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Model providers (the built-in Ollama first, then the saved ones)
         * @description The `ollama` provider always exists (`builtin: true`), takes its address from the Ollama setting and cannot be edited or deleted here. `remote` is `true` when the address is not this machine. A key is never returned: only `key_set`.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description List of providers. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            providers?: components["schemas"]["Provider"][];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /**
         * Adds a provider
         * @description `type` is `ollama` (another Ollama, with the address rules of the Ollama setting) or `openai` (any compatible server: OpenAI, OpenRouter, Together, Groq, vLLM, LM Studio, llama.cpp). For `openai` the address carries an `http` or `https` scheme, no credentials, query or fragment, and its path is empty or ends in `/v1`. Without `id` it is derived from the name. The key is saved in `keys.json` (permissions 600), never in `settings.json`, and is not sent over plain `http` to another machine (use `https`).
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["ProviderInput"];
                };
            };
            responses: {
                /** @description Provider created. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Provider"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/providers/presets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The OpenAI-compatible providers the program knows
         * @description Claude (Anthropic), Gemini (Google), OpenRouter and OpenAI, in order of preference, each with its address, whether it lists models, suggested text and vision models (checked on `models_checked`; the person edits them), where the key comes from and the caveats of its compatibility layer. `POST /api/providers` with `preset` and a `key` is enough to get a working provider. In the public edition these are the only hosts a saved provider may have.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The presets. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            presets: components["schemas"]["ProviderPreset"][];
                            /** @description The date the suggested model names were checked. */
                            models_checked: string;
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/providers/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /**
         * One provider
         * @description The provider as `GET /api/providers` lists it (the built-in `ollama` included): `has_key` says whether it has a key, and the key is never in the answer.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The provider. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Provider"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        /**
         * Edits a saved provider
         * @description An absent `key` leaves the key as it is, an empty one removes it (the provider stays) and any other value saves it. The built-in `ollama` provider is not edited here: its address is changed in the Ollama settings.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["ProviderInput"];
                };
            };
            responses: {
                /** @description Provider after the change. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Provider"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        post?: never;
        /**
         * Deletes a provider and its key
         * @description Deletes its record, its key and the acknowledgement of its address. A provider that a task is routed to is not deleted (`409` naming the task): route the task elsewhere first, so that no task is left pointing at a provider that is gone.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/providers/{id}/test": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Tests a provider: one short chat, and its models when it lists them
         * @description An `openai` provider gets one short chat (`Reply with OK`, at most 512 tokens so that a model that thinks first can answer) to its text model in 10 seconds at most: `ok` is true when it answers with content, and `chat_ms` is how long it took. Its models (`GET /v1/models`) are listed in 5 seconds when `lists_models` is true (names without Gemini's `models/` prefix); otherwise `models_note` says they are typed by hand. A provider with no text model is tested by its list alone. An Ollama is tested by its tags. No redirect is followed, at most 4 MiB are read and 200 models returned. It sends nothing from the user; the key goes only to the provider itself, as Bearer. A provider that does not answer or rejects the key (`the key was rejected by <host>`) is a normal response (`ok: false` with the reason), not an HTTP error. The result is remembered (`tested_at`, `test_ok`) and forgotten when the key or the address changes.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Test result. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            ok?: boolean;
                            host?: string;
                            remote?: boolean;
                            /** @description Milliseconds the short chat took. */
                            chat_ms?: number;
                            /** @description Why there are no models, when the provider does not list them. */
                            models_note?: string;
                            models?: {
                                name?: string;
                                /** @description Ollama only. */
                                vision?: boolean;
                            }[];
                            error?: string;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/routing": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Which provider runs each task
         * @description Five tasks: `assistant` (prompt assistant: image, motion, song and music-video storyboard), `describe_image`, `describe_video`, `quality` (clip quality review) and `motion_graphics` (writing the HTML page of a motion graphic or overlay, text model). By default all go to the built-in Ollama. `model` is the provider's text model for `assistant` and the vision model for the others (empty on an Ollama with no declared model). `remote` says whether the provider is not this machine and `consented` whether the user agreed to send data to its current address. `max_calls` is the cap on calls from one job to a remote provider.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Routing in use. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Routing"];
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        /**
         * Changes the provider of one or more tasks, or the call cap
         * @description `routing` assigns a provider id to a task (`ollama` returns it to the built-in one). Routing a task to a **remote** provider requires the user's acknowledgement that the images, videos or texts of that task will leave this computer: it is given here with `acknowledge_remote: true` or beforehand with `POST /api/providers/{id}/acknowledge`; without it, `400` with the code `consent_required`. An OpenAI-compatible provider without the model the task needs is rejected (`no_model`). Nothing changes if anything fails. `max_calls` (at least 1; default 60) is the cap on calls per job to a remote provider.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description Task → provider id. */
                        routing?: {
                            [key: string]: string;
                        };
                        acknowledge_remote?: boolean;
                        max_calls?: number;
                    };
                };
            };
            responses: {
                /** @description Routing after the change. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Routing"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/providers/{id}/acknowledge": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Agrees to send data to a remote provider, at its current address
         * @description It is saved tied to the provider and its base address: if the address changes it has to be accepted again. The built-in provider does not need it (404).
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The provider. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Provider"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/generation/options": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Which ways there are to make a video and with which models an image can be retouched
         * @description The ways of making a video now (`video`, in stable order; the first available one is the default) and the models an image can be retouched with (`image_models`), each with what a client needs to draw its form without knowing the engines. An option this machine cannot run comes with `available: false` and the `reason`. A server that hides adult content does not offer the models made for adults (nor in the catalog): they do not exist for the API. The identifiers of the video options (`h3-full`, `wan-high`, `ltx`, `h3-draft`, `wan-medium`, `wan-low`, `ad-high`, `ad-medium`, `ad-low`) are those of the interface. `estimate` is the seconds of a generation at the best quality, 16:9 and with no start image; it does not grow with the duration, because the motion repeats (`clip_seconds`).
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Options. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["GenerationOptions"];
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/generations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists the video generations, most recent first
         * @description The list can be paged (`limit`, `offset`, `sort`) and kept to some clients (`client`); with no parameter it answers every generation. `400` for a value that is not valid.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Only the calls made by these clients (comma separated: names, `embedded` or `unknown`). */
                    client?: string;
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description `created_at` (newest first by default); a `-` before it reverses the order. */
                    sort?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Generations. With a page parameter the headers `X-Total-Count` and `Link` say how many there are and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Generation"][];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /**
         * Makes a video in a single call
         * @description Plans the generation (engine, models, resolution, duration, audio), creates it as a project of its own (hidden: it does not appear in `GET /api/projects`, the storage or the per-project statistics), launches its run on the usual queue and answers `202` with its identifier and the run's. With a start image the request is `multipart/form-data` (`request` part with the JSON and `image` part); without it, `application/json`. The duration is the scene's: the engine's clip is short (`clip_seconds`) and repeats until it fills it; clips are not chained. `422` with the reason if the option does not accept the request (duration, aspect ratio, quality, audio, unknown option, neither prompt nor image) or if the server does not keep adult content; `503` if the option cannot be run now. In both cases nothing is created.
         *
         *     Besides the start image it accepts an **end image** (`end_image`) with the options whose `inputs` says `end_image: true`, and **references** (images, videos and audios) with those that advertise `reference_images` (`h3-ref`, `h3-ref-draft`), with the maximums and durations of `inputs`, which depend on the card. References cannot be combined with `image` or `end_image`, and carry at least one image, which anchors the scene and is the first reference; in the prompt they are named `<Picture 1>`, `<Picture 2>`… in the order of the parts. An end image needs the start one. With an end image the clip does not go back and forth: it plays once and its last frame is held until the duration is filled. `reuse_inputs_of` uses the files of another generation without sending them again. Each rejection is a `422` with the part and what is accepted.
         *
         *     With the option `blender` the video is a **3D scene** that Blender draws: the request carries `blender: {description}` (the JSON of a scene, in the body or in the `request` part), no prompt is needed and no picture or reference is accepted. The description is checked as a hand-written one against the request's `duration` (no design, no tempo: keys in seconds, `#rrggbb` colours, no font files), `422` naming each fault by its place in the JSON and nothing created; it is stored in the project's `sources/` as `<id>.scene.json` and reported in `inputs` with `kind: scene`. The `aspect_ratio` shapes the frame and `quality` the size and the samples. `reuse_inputs_of` of a generation made this way copies its scene (`422` for another option); a `blender.description` sent with it wins.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["GenerationRequest"];
                    "multipart/form-data": {
                        /** @description The request JSON (`GenerationRequest`). */
                        request: string;
                        /**
                         * Format: binary
                         * @description Start image: png, jpg, jpeg or webp.
                         */
                        image?: string;
                        /**
                         * Format: binary
                         * @description End image (png, jpg, jpeg or webp): only with the options that have `inputs.end_image`; needs `image`.
                         */
                        end_image?: string;
                        /** @description Reference images, in order (the first anchors the scene). Only with the options that have `inputs.reference_images`. */
                        reference_images?: string[];
                        /** @description Reference videos (mp4, mov, webm or mkv), each up to `inputs.reference_videos.max_seconds`. */
                        reference_videos?: string[];
                        /** @description Reference audios (mp3, wav, m4a, aac, ogg or flac), each up to `inputs.reference_audios.max_seconds`. */
                        reference_audios?: string[];
                    };
                };
            };
            responses: {
                /** @description Generation accepted. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Generation"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                422: components["responses"]["Unprocessable"];
                /** @description The option cannot be run now (`unavailable`, with the reason). */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/generations/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * State and progress of a generation
         * @description `state` is `queued`, `running`, `done` or `failed`; `progress` goes from 0 to 100 according to the run phases that have finished; when done, `video` is the video's address (a read-only artifact, with the same access as the rest of the API) and, if it failed, `error` says why. Events are followed at `GET /api/runs/{run_id}/events`.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The generation. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Generation"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        /** Cancels and deletes a generation with its files and its run history */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        options?: never;
        head?: never;
        /**
         * Changes the client label of a generation
         * @description Sends `client` (a client name, `^[a-z0-9-]{1,32}$`, or `null` or an empty text to remove it: the label `unknown` applies again) and nothing else. The label is a visual category: it changes where the item says it came from, in the item, in the listings and in `GET /api/clients`, and nothing else. The runs already made keep the label they had. `400` for another field or a name that is not valid, `404` for an unknown item (or one for adults on a censored server), `409` while it has an active or queued run.
         */
        patch: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        client: string | null;
                    };
                };
            };
            responses: {
                /** @description The item with its new label. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Generation"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        trace?: never;
    };
    "/api/hyperframes/blocks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists the HyperFrames blocks
         * @description The whole blocks kept by the server (the registry of HyperFrames imported as they are, not as music-motion parts), each with its title, tags, size, length, licence, where it comes from, the result of the minimum checks (`state`: `ok`, `needs-files` when the registry lists files it does not ship, `needs-gpu`, `failed` or `unchecked`) and the address of its thumbnail. Filter by text (`q`: name, title, description and tags), by `tag` and by `state`. `libs_installed` says whether the libraries the blocks load (three, gsap, d3...) are kept on the server; if not, `fix` is the command. The records are rows of the database (the files of a block stay in its folder). The list can be paged: `limit` and `offset`, and `sort` = `name` (the default) or `title`, with a `-` for descending order; `total` and `states` count everything that matches, not only the page, and with a page parameter `X-Total-Count` and `Link` say where the other pages are. With none of them it answers every block.
         */
        get: {
            parameters: {
                query?: {
                    q?: string;
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description `name` (the default) or `title`; a `-` before it reverses the order. */
                    sort?: string;
                    tag?: string;
                    state?: "ok" | "needs-files" | "needs-gpu" | "failed" | "unchecked";
                    kind?: "block" | "component";
                    family?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The blocks. With a page parameter the headers `X-Total-Count` and `Link` say how many there are and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["HFBlockList"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hyperframes/blocks/import": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Imports the blocks of a HyperFrames clone
         * @description Copies the blocks of `registry/blocks` of a clone of HyperFrames that is on this server (`dir`, absolute) into the catalog, whole and untouched, and, unless `check` is false, runs the minimum checks on each (it draws with nothing asked from outside, two passes give the same frames, no script error, something moves). A block the user edited is kept unless `force` is true. It can take minutes for all 210. The answer has one line per block and the report of the whole catalog. `422` for a `dir` that is not an absolute folder, `503` without Chrome.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["HFImportBody"];
                };
            };
            responses: {
                /** @description What became of each block and the report. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["HFImportAnswer"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                422: components["responses"]["Unprocessable"];
                /** @description Chrome is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hyperframes/blocks/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Reads a block
         * @description The block as the list gives it plus the text of its main file (`html`) and the names of its files.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The block. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["HFBlockDetail"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        /**
         * Edits a block
         * @description Replaces the main file of a block after the minimum checks. A block that does not pass them is refused with `422` naming the problems and the stored one does not change. The block is marked `edited`, so a later import does not overwrite it (unless `force`), and its thumbnail is drawn again. `503` without Chrome.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["HFPutBody"];
                };
            };
            responses: {
                /** @description The block as the list gives it. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["HFBlock"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
                /** @description Chrome is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        /**
         * Deletes a block
         * @description Deletes the record of the block and its folder (its files, its thumbnail) and answers `204`; `404` for a block that does not exist. A part that was made from the block (`veritmo parts import-hyperframes`) is a part of its own and is never deleted with it.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hyperframes/blocks/{name}/thumbnail": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The thumbnail of a block
         * @description A JPEG of the block at 40% of its length, 640 pixels wide. The server draws it the first time and keeps it. `503` without Chrome or when the block cannot be drawn (the message says so, and names the missing libraries if that is why).
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The picture. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "image/jpeg": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                /** @description Chrome is missing or the block cannot be drawn. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hyperframes/blocks/{name}/frame": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A frame of a block
         * @description The block drawn at `t` seconds (at 40% of its length without it), as a PNG at its own size. `422` for a `t` outside the block.
         */
        get: {
            parameters: {
                query?: {
                    t?: number;
                };
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The frame. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "image/png": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
                /** @description Chrome is missing or the block cannot be drawn. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hyperframes/blocks/{name}/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Previews an edit of a block
         * @description The block drawn with another main file (`html`) at `t` seconds (40% of its length without it), as a PNG. Nothing is stored.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["HFPreviewBody"];
                };
            };
            responses: {
                /** @description The frame. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "image/png": string;
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
                /** @description Chrome is missing or the block cannot be drawn. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hyperframes/blocks/{name}/check": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Runs the minimum checks on a block
         * @description Runs them again and keeps the result in the block. It takes a few seconds. `503` without Chrome.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The block and what the checks found. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["HFCheckAnswer"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                /** @description Chrome is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hyperframes/blocks/{name}/render": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Renders a block to a clip
         * @description Plays the block to an MP4 with no song: the frames come from the block's own timeline, at `duration` seconds (the block's own by default, at most 60) and `fps` (30 by default, at most 60), with `variables` laid over the defaults the block declares. The clip is kept in the clips folder of the catalog and the answer says where (`path`, for a project's scene `clip`, and `url`). The same request gives the same file and a clip already there is not drawn again. It can take a minute. `422` for a duration or a frame rate out of range, `503` without Chrome or ffmpeg.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["HFRenderBody"];
                };
            };
            responses: {
                /** @description The clip. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["HFClip"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
                /** @description Chrome or ffmpeg is missing */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/hyperframes/clips/{file}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Reads a rendered clip
         * @description The MP4 a render made (`url` of its answer). Range requests are served.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    file: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The video. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "video/mp4": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/catalog": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The parts, characters and options a piece is made with
         * @description What is needed to draw a piece's form without knowing the engine: the catalog's animated parts (with their parameters, limits and levels), the characters and backgrounds of the illustrated library, the levels, the styles, the frame rates, a character's actions, the typefaces and the modes. It is read on each request: a part or a character added in the user's folder appears in the next one. The scenes written for the verses of a piece (parts with `scene`) are **not** in `parts` unless asked for: `include=scene` adds all of them, `piece=<id>` adds those written for that piece.
         */
        get: {
            parameters: {
                query?: {
                    /** @description `scene` adds every scene part. */
                    include?: "scene";
                    /** @description Adds the scene parts written for this piece. */
                    piece?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The catalog. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicMotionCatalog"];
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/parts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists the parts of the catalog in pages
         * @description The parts of the catalog (the ones that come with the program and the user's), each as `GET /api/music-motion/catalog` lists it. The scenes written for a piece are left out unless `scene=true` (only them) or `piece` is given (only those of that piece, which implies `scene=true`). A list that can be paged (see the parameters `limit`, `offset`, `sort` and `q`): it sorts by `name` (the default) or `updated_at` (the parts that come with the program have none), `q` is searched in the name and the description, and without any of the four it answers every part as the catalog does. `400` for a `source`, `scene`, `kind` or `sort` that is not one of the values.
         */
        get: {
            parameters: {
                query?: {
                    source?: "user" | "builtin";
                    /** @description Only the parts that support the level. */
                    level?: "simple" | "medium" | "advanced";
                    scene?: "true" | "false";
                    /** @description The id of a piece: only the scenes written for it. */
                    piece?: string;
                    /** @description `vector`: only the parts drawn in the vector editor, those whose fragment carries a `<script data-vector-model>`; it is applied before the page is cut, so `X-Total-Count` and the page count only them. The model inside is not validated here. */
                    kind?: "vector";
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description The field to sort by, with a `-` before it for descending order. Each list names the fields it accepts; any other is a 400 that names them. Without it the list keeps the order it has. */
                    sort?: components["parameters"]["ListSort"];
                    /** @description A text searched, without regard to case, in the text fields the list names. It combines with the filters the list has. */
                    q?: components["parameters"]["ListQuery"];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The parts. With `limit`, `offset`, `sort` or `q` the headers `X-Total-Count` and `Link` say how many match and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicPart"][];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /**
         * Creates a part of the user's
         * @description Keeps a new part of the user's from its `manifest` and `fragment`, with the checks of an approval (manifest and fragment rules, page, motion, two identical drawings), without going through a draft. `409` when the catalog already has a part of that name (one of the user's or one that comes with the program); `422` with the problems, and nothing is kept; `503` if Chrome is missing.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["PartDraftPut"];
                };
            };
            responses: {
                /** @description The part as the catalog lists it. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicPart"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description The catalog already has a part of that name. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description The part does not pass the checks; the problems are in the answer. */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description Chrome is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/parts/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Reads back a part
         * @description The `manifest` and the `fragment` (`part.html`) of a part of the catalog, the user's (`source: user`) or one that comes with the program (`source: builtin`), so a part can be carried to another server (post them as a part draft there) or drawn in a browser. `404` for a name that is not a part or is not a valid name. It holds only what is in the two files, and `origin` when the part has one.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The part. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicUserPart"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        /**
         * Replaces a part of the user's
         * @description Writes a new `manifest` and `fragment` over a part of the user's folder, with the checks of an approval (manifest and fragment rules, page, motion, two identical drawings), without going through a draft. The manifest must keep the name of the part. The part keeps its origin and the catalog lists the change at once. `409` for a part that comes with the program (`source: builtin`); `422` with the problems, or with a manifest that names another part, and nothing changes; `503` if Chrome is missing.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["PartDraftPut"];
                };
            };
            responses: {
                /** @description The part as the catalog lists it. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicPart"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description Chrome is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        /**
         * Deletes a part of the user's
         * @description Removes the part's folder; the catalog stops listing it at once. `409` if a piece's script (main part, extra or layer item) or a style uses it, naming them in the message, unless `force=true`; `409` too for a part that comes with the program (`source: builtin`). Nothing is changed in the pieces or styles that used it: they stop being valid until they get another part.
         */
        delete: {
            parameters: {
                query?: {
                    /** @description Delete it even if pieces or styles use it. */
                    force?: boolean;
                };
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/part-drafts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists the part drafts, most recent first
         * @description A draft is a new part written by the assistant from a sentence and, if given, an image. It is not in the catalog until it is approved. The list carries neither `manifest` nor `fragment` (they are in the read of one). `state`, `piece` (the drafts of the scenes written for that piece) and `kind` (`scene`: a draft written for a scene of a piece; `part`: a part of the catalog) narrow it, they combine, `q` is searched in the request and the name without regard to case, `sort` is `created_at` (newest first by default) or `name`, and `limit` and `offset` take a page; with none of `state`, `piece`, `kind`, `q`, `sort`, `limit` and `offset` it answers every draft, as it always did. `400` for a value that is not valid.
         */
        get: {
            parameters: {
                query?: {
                    state?: "writing" | "ready" | "failed";
                    /** @description The id of a piece: only the drafts of the scenes written for it. */
                    piece?: string;
                    /** @description `scene`: only the drafts written for a scene of a piece; `part`: only the drafts of a part of the catalog. */
                    kind?: "scene" | "part";
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description The field to sort by, with a `-` before it for descending order. Each list names the fields it accepts; any other is a 400 that names them. Without it the list keeps the order it has. */
                    sort?: components["parameters"]["ListSort"];
                    /** @description A text searched, without regard to case, in the text fields the list names. It combines with the filters the list has. */
                    q?: components["parameters"]["ListQuery"];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Drafts. With a filter or a page parameter the headers `X-Total-Count` and `Link` say how many match and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            drafts: components["schemas"]["PartDraft"][];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /**
         * Requests a part draft from a sentence and, optionally, an image
         * @description The JSON body may be up to 8 MiB (`x-max-body-bytes`: 8388608), enough for a part sent as text with a vector drawing or a picture in it; a larger one is `400` naming the limit.
         *
         *     With a JSON body (`request` and, to use a frame from the library, `reference_id` and `frame`, one of `analysis.frames`) or with `multipart/form-data` (`request` and, if wanted, `file` with a png, jpg or webp of up to 20 MB). The image is optional: without it the part is written from the sentence alone (`with_picture` is `false`). Answers `202` with the draft in the `writing` state; the work continues in the background and moves to `ready` or to `failed` (with `error`). If there is an image, the age is checked before writing anything: a minor, or a person whose age cannot be confirmed, stops the draft and the image is not kept. The assistant is asked up to 3 times, with the reason for the previous rejection. `422` with the reason if the sentence is missing or exceeds 500 characters, the reference or the frame are not valid or the file is not an image (nothing is created); `409` while a run is queued or active and the model is local; `503` with the reason if there is no Chrome or assistant, or if an image is given and there is no vision model (a given image is not discarded in order to continue without it).
         *
         *     **Choosing the model:** `model` (in the JSON body, or a `model` field of the form) names one of the installed models (`GET /api/assist/models`) that writes the part instead of the one the motion-graphics task is routed to. One that is not installed is `422` naming it and the installed ones, and nothing is created. The draft keeps it (`model`), and a retry writes with the same one. It does not choose the vision model that reads an image.
         *
         *     **Choosing the provider:** `provider` (JSON body or form field) is the id of a saved provider (`GET /api/providers`) that writes the part instead of the `motion_graphics` routing, for this draft only (the routing is not written); `model` then names a model of that provider. A remote provider needs consent (`400 consent_required`), an unknown one is `400` naming it, and both are refused before anything is created. The draft keeps it (`provider`) and a retry uses the same one.
         *
         *     **A scene for a verse:** a JSON body with `scene: {piece, script_piece, brief?}` (JSON only; with it `request` is **not needed** and, when sent, is taken as the idea if there is no `brief`; without `scene`, `request` stays required). The server builds the writer's whole input from the saved piece: the script piece's lines with their words and times (in the piece's seconds) and keyword, the hit, the section and its number, the mode, the resolved design, the length, the parts of the neighbouring pieces and the scene rubric; no lyric is sent by the client. `brief` is the idea or metaphor asked for (up to 500 characters, else `422`). An unknown `piece` or `script_piece` is `404` and a piece with no script `422`, before anything is created. The draft carries `scene` and `brief`, is written with the scene instruction, may draw the lyric itself (`verse: own` in its manifest), is checked and previewed in the verse's own lines and fails when a word is not drawn at its time. The part it becomes is named `scene-<short>-<n>` (`<short>` is the end of the piece's id, so the name fits the 32 characters a part name has; the piece is in the manifest's `scene.piece`) and its manifest carries `scene`. `multipart` does not take `scene`. `manifest`/`fragment`, a reference or a frame with `scene` is `422`. A server that has scenes lists `scene` in the `features` of the catalog.
         *
         *     **From scratch, with no assistant:** a JSON body with `manifest` and `fragment` (strings, as in the draft's `PUT`) instead of `request`. They are checked like an edit is (rules, page, motion, a name that is not in the catalog) and the preview is drawn before answering `200` with the draft: `ready`, or `failed` with its `problems` (and the two files, so it can be edited with `PUT`) if they do not pass. It needs only Chrome (`503` without it), no assistant and no vision model. `manifest`/`fragment` with a picture or a frame is `400`.
         *
         *     **Change an existing part with the assistant:** `request` (the instruction, 1 to 500 characters) together with `manifest` and `fragment` (the current text; the manifest must be a JSON with its `name`). The assistant starts from that text instead of from nothing and writes the changed version; it is the same flow as a draft asked for with a sentence (`202` with the draft `writing`, the same checks and preview, up to 3 attempts, then `ready` or `failed`). The draft has `replaces`: the name of the given manifest, which the new version may keep although the catalog already has it (it keeps it unless the instruction asks for another). To store the result over an approved part, send its `manifest` and `fragment` with `PUT /api/music-motion/parts/{name}`; `approve` still refuses a name the catalog has. `422` if the manifest or the fragment is missing or the manifest has no name; with a picture or a frame, `400`. It needs the assistant like a draft from a sentence (`503`, `409` as there).
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["PartDraftRequest"];
                    "multipart/form-data": {
                        request?: string;
                        /** Format: binary */
                        file?: string;
                    };
                };
            };
            responses: {
                /** @description A draft made from a manifest and a fragment (`ready` or `failed`). */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PartDraft"];
                    };
                };
                /** @description Draft accepted; it is being written. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PartDraft"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description Chrome, the assistant or, with an image, the vision model is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/part-drafts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** A draft with its manifest, its fragment, its problems and its preview */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The draft. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PartDraft"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        /**
         * Replaces a draft's manifest and fragment
         * @description They are checked like any part (manifest and fragment rules, page, motion, two identical drawings, a name that is not in the catalog). If they pass they are saved, another preview is drawn and the draft becomes `ready`; otherwise, `422` with the problems and the draft does not change. `409` while it is being written.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["PartDraftPut"];
                };
            };
            responses: {
                /** @description The draft. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PartDraft"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description Chrome is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        /**
         * Deletes a draft with its files
         * @description If it is being written, it stops the work.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/part-drafts/{id}/retry": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Another attempt on a failed draft
         * @description Asks the assistant for the part again with the same sentence and the same description of the image (it is not described again). Answers `202` with the draft in `writing`. `422` if it is not `failed` or if its image was deleted (because of a minor); `409` if it is being written or there is a run with a local model; `503` if Chrome or the assistant is missing.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Another attempt in progress. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["PartDraft"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description Chrome or the assistant is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/part-drafts/{id}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Approves a draft: the part moves to the catalog
         * @description Only a `ready` draft. It is checked again, the manifest and the fragment are copied to the user's parts folder (where the catalog lists it) and the draft is deleted. Answers the part as the catalog lists it. `409` if that folder already has a part with that name (the name is changed by editing the draft) or if it is being written; `422` if it is not `ready` or no longer passes the checks. Nothing approves a draft by itself.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The new catalog part. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicPart"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description Chrome is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/part-drafts/{id}/preview/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A frame of a draft's preview
         * @description `name` is one of those in `preview` (for example `01.png`).
         */
        get: {
            parameters: {
                query?: {
                    /** @description Ticket from `POST /api/auth/ticket`, for clients that cannot send headers. */
                    ticket?: components["parameters"]["Ticket"];
                };
                header?: never;
                path: {
                    id: string;
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The frame. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "image/png": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/presets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists the styles, most recent first
         * @description A style is a design, a rhythm and a list of catalog parts taken from a reference; a piece can start from one (`preset` when creating it). A style is kept even if its reference is deleted. `q` is searched in the name without regard to case, `sort` is `created_at` (newest first by default) or `name`, and `limit` and `offset` take a page; with none of them it answers every style, as it always did. `400` for a value that is not valid.
         */
        get: {
            parameters: {
                query?: {
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description The field to sort by, with a `-` before it for descending order. Each list names the fields it accepts; any other is a 400 that names them. Without it the list keeps the order it has. */
                    sort?: components["parameters"]["ListSort"];
                    /** @description A text searched, without regard to case, in the text fields the list names. It combines with the filters the list has. */
                    q?: components["parameters"]["ListQuery"];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Styles. With a page parameter the headers `X-Total-Count` and `Link` say how many match and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            presets: components["schemas"]["MotionPreset"][];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /**
         * Extracts a style from an already analysed reference, or makes one from its fields
         * @description Without `reference_id` the style is made from `name` (required), `design`, `rhythm` and `parts`, with the same validation as `PUT /presets/{id}` (`422` naming the field), and no reference or assistant is involved; sending `reference_id` together with those fields is a `422`. With `reference_id`:
         *             The design comes from the video's colors by rules (always valid: if the accent does not contrast enough it is
         *     adjusted and the style says so in `adjustments`), the typefaces and finishes from what the description of the look says, the rhythm from how long a shot lasts, and the parts are chosen by the assistant from the description and the catalog (without an assistant, or if it fails, the list stays empty and the style is made anyway). `422` with the reason if the reference does not exist or is not ready yet. Answers `201`.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["MotionPresetRequest"];
                };
            };
            responses: {
                /** @description Style created. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MotionPreset"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/presets/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** A style */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The style. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MotionPreset"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        /**
         * Replaces a style's name, design, rhythm and parts
         * @description Validates the whole style (the design as a whole design, the rhythm between 2 and 15 seconds, the catalog parts without repeats and at most 8): `422` with the reason, which names the field (`design.accent`, `rhythm`, `parts[0]`…).
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["MotionPresetPut"];
                };
            };
            responses: {
                /** @description The style. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MotionPreset"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
            };
        };
        post?: never;
        /** Deletes a style */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/references": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists the references, most recent first
         * @description The reference library: videos given as an example of a good piece. Each one with its state (`analysing`, `ready` or `failed`), title, tags and, if ready, its analysis. `state` keeps the ones in that state, `q` is searched in the title and the address without regard to case, `sort` is `created_at` (newest first by default) or `title`, and `limit` and `offset` take a page; with none of them it answers every reference, as it always did. `400` for a value that is not valid.
         */
        get: {
            parameters: {
                query?: {
                    state?: "analysing" | "ready" | "failed";
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description The field to sort by, with a `-` before it for descending order. Each list names the fields it accepts; any other is a 400 that names them. Without it the list keeps the order it has. */
                    sort?: components["parameters"]["ListSort"];
                    /** @description A text searched, without regard to case, in the text fields the list names. It combines with the filters the list has. */
                    q?: components["parameters"]["ListQuery"];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description References. With a filter or a page parameter the headers `X-Total-Count` and `Link` say how many match and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            references: components["schemas"]["MotionReference"][];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /**
         * Adds a reference from a YouTube address or an uploaded video
         * @description With a JSON body (`url`, `title`, `notes`, `tags`) it takes the address of a YouTube video like a project's sources (no account or cookies); with `multipart/form-data` it receives the video in the `file` field (and `title`, `notes`, `tags`). Answers `202` with the reference in the `analysing` state: the analysis is done in the background and the reference moves to `ready` or to `failed` (with the reason in `error`). `422` with the reason if the address is not valid, the file is not a video or the video lasts more than 20 minutes; in that case nothing is created. The video is not kept: only its key frames and the analysis. A reference does not leave the server nor is it used to generate images or video.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["MotionReferenceRequest"];
                    "multipart/form-data": {
                        /** Format: binary */
                        file?: string;
                        title?: string;
                        notes?: string;
                        /** @description JSON list of tags or comma-separated tags. */
                        tags?: string;
                    };
                };
            };
            responses: {
                /** @description Reference accepted; it is being analysed. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MotionReference"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                422: components["responses"]["Unprocessable"];
                /** @description yt-dlp is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/references/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** A reference with its analysis */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The reference. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MotionReference"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        /**
         * Deletes a reference with its files
         * @description If it is being analysed, it stops the analysis.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        options?: never;
        head?: never;
        /**
         * Changes a reference's title, notes or tags
         * @description Each field is optional; one that is not sent stays as it was. `422` if any is not valid.
         */
        patch: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["MotionReferencePatch"];
                };
            };
            responses: {
                /** @description The changed reference. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MotionReference"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
            };
        };
        trace?: never;
    };
    "/api/music-motion/references/{id}/learn": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Learn from a reference
         * @description Learns from a `ready` reference in the background and proposes only what is different from what exists: one style and up to three parts. A proposal whose distance to the closest style, part or draft is below the threshold of the `strictness` is not made and is listed under `discarded` with the reason. A style that is kept is a normal style (`origin` `learned`); a part is a draft (`origin` `learned`) until it is approved. Nothing enters the catalog by itself. Without an assistant, a browser or a vision model the style is still drawn and what was left out is said in `skipped`. Answers `202` with the learning in `running`; read it with `GET /api/music-motion/learnings/{id}`. If a learning of this reference is running it answers `200` with that one and starts nothing. `404` for a reference that does not exist, `409` if it is not `ready`, `422` for a strictness that is not `low`, `normal` or `high`.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["LearnRequest"];
                };
            };
            responses: {
                /** @description A learning of this reference was already running. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Learning"];
                    };
                };
                /** @description The learning started. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Learning"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/learnings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The learnings, newest first
         * @description `reference` (or `reference_id`, its old name) keeps the learnings of that reference and `state` the ones in that state; `q` is searched, without regard to case, in the text a learning lists (why it failed, the names of the styles and part drafts it learned, what it discarded and what it skipped, with the reasons). With any of them, or with `sort` (`created_at`), `limit` or `offset`, it is a filtered or paged list; with none it answers every learning.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Only the learnings of this reference. */
                    reference?: string;
                    /** @description The old name of `reference`. */
                    reference_id?: string;
                    state?: "running" | "ready" | "failed";
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description The field to sort by, with a `-` before it for descending order. Each list names the fields it accepts; any other is a 400 that names them. Without it the list keeps the order it has. */
                    sort?: components["parameters"]["ListSort"];
                    /** @description A text searched, without regard to case, in the text fields the list names. It combines with the filters the list has. */
                    q?: components["parameters"]["ListQuery"];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The learnings. With a filter or a page parameter the headers `X-Total-Count` and `Link` say how many match and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            learnings: components["schemas"]["Learning"][];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/learnings/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A learning with its proposals
         * @description What the learning kept (`styles` and `part_drafts`, each with what became of it now), what it dropped as too similar (`discarded`) and what it could not do (`skipped`). The drafts are read live: one that is still being written says `writing`. An item that no longer exists (deleted, or a draft approved into the catalog) says `gone`. A learning that was running when the server stopped reads `failed`.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The learning. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Learning"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        /**
         * Deletes a learning
         * @description Deletes the record of the learning, never the style or the part drafts it proposed. `409` while it is running.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/references/{id}/breakdown": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Finds the shots of a reference again and has them read
         * @description Computes the shots, the rhythm sheet and, with `read` (`true` by default), the readings of the vision model for a `ready` reference, in the background; the key frames, colors, tempo and look do not change. The video is not kept, so it is fetched again from the address the reference was added with: one made from an uploaded file has none and is refused with `422`. Follow it in `analysis.breakdown_state` of `GET /api/music-motion/references/{id}`. `409` while a job of this reference is running.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": components["schemas"]["MotionBreakdownRequest"];
                };
            };
            responses: {
                /** @description Started; the reference with `analysis.breakdown_state` `pending`. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MotionReference"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/references/{id}/frames/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A key frame of a reference
         * @description `name` is one of those in `analysis.frames` (for example `03.jpg`).
         */
        get: {
            parameters: {
                query?: {
                    /** @description Ticket from `POST /api/auth/ticket`, for clients that cannot send headers. */
                    ticket?: components["parameters"]["Ticket"];
                };
                header?: never;
                path: {
                    id: string;
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The frame. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "image/jpeg": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists the pieces, most recent first
         * @description Summaries, without the script, the design or the song map (they are in `GET /api/music-motion/pieces/{id}`). A list that can be paged: `limit` and `offset` take a page, `sort` is `created_at` (newest first by default) or `title` (`-` before it for descending order), `q` is searched in the title without regard to case and `client` keeps the pieces of one client; they combine. With none of `limit`, `offset`, `sort` and `q` it answers every piece, as it always did. `project`, `track_id` and `variant` keep only the pieces made from one song (the videoclips of a song) and `state` (one or several of `draft`, `queued`, `running`, `done`, `failed`, comma separated) the pieces in those states; they combine with the others. The state of a piece is kept with it and updated when its run is queued, starts, succeeds, fails, is cancelled or is interrupted, when the server starts, when its storage is cleaned and each time the piece is read, so the state a piece answers is the one the filter uses; a video deleted by hand is seen at the next of those. `q` also matches the title the song had when the piece was made. `400` for a parameter that is not valid.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Only the pieces of this client. */
                    client?: string;
                    /** @description Only the pieces made from a song of this music project. */
                    project?: string;
                    /** @description Only the pieces made from this track (the `source.track_id` of the piece). */
                    track_id?: string;
                    /** @description Only the pieces made from this version of the track, counted from 0 (the `v1` of a song is 0). Not a whole number from 0: `400`. */
                    variant?: number;
                    /** @description Only the pieces in these states, comma separated: `draft`, `queued`, `running`, `done`, `failed`. Any other: `400`. */
                    state?: string;
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description The field to sort by, with a `-` before it for descending order. Each list names the fields it accepts; any other is a 400 that names them. Without it the list keeps the order it has. */
                    sort?: components["parameters"]["ListSort"];
                    /** @description A text searched, without regard to case, in the text fields the list names. It combines with the filters the list has. */
                    q?: components["parameters"]["ListQuery"];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Pieces. With `limit`, `offset`, `sort` or `q` the headers `X-Total-Count` and `Link` say how many match and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicPiece"][];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /**
         * Creates a piece from a song of a music project
         * @description Reads the song (tempo, beats, sections, lyrics with timings and volume: the song map), picks a design and proposes a script with a fixed rule (no assistant: it is immediate), and saves everything as a piece of its own (a hidden project: it does not appear in `GET /api/projects`, the statistics or the per-project storage, unless `managed=all` asks for the animations). Without `style` it is `typographic`; without `level`, `simple`; without `fps`, 30 (24 in the `illustrated` style); without `resolution`, 1280x720. If the song has not been transcribed, the lyrics' verses are distributed across its sections and `song_map.words_estimated` is `true`. `422` with the reason if anything is not valid (level, style, speed, resolution, client, design, unknown song); in that case nothing is created. Answers `201`.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["MusicPieceRequest"];
                };
            };
            responses: {
                /** @description Piece created. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicPiece"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/counts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * How many pieces there are in each state
         * @description The number of pieces in each state under the filters of the list except `state` (`client`, `project`, `track_id`, `variant` and `q`; `sort`, `limit` and `offset` are not read), so that a screen that pages the list counts its chips without reading pages. A piece whose state was never kept counts as a draft. Pieces that the server does not show (content for adults on a server that hides it) are not counted. `400` for a filter that is not valid.
         */
        get: {
            parameters: {
                query?: {
                    client?: string;
                    project?: string;
                    track_id?: string;
                    variant?: number;
                    /** @description Searched in the title of the piece and the title of its song. */
                    q?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The counts; `total` is the sum of the five. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicPieceCounts"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A piece with its design, its script and its song map
         * @description `state` is `draft` (not yet drawn), `queued`, `running`, `done` or `failed`; `progress` goes from 0 to 100; when done, `video` is the video's address (a read-only artifact). `estimate` is a forecast of the drawing time (always `estimate: true`), corrected with how long the previous drawings took on this machine. Events are followed at `GET /api/runs/{run_id}/events`.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The piece. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicPiece"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        /**
         * Cancels and deletes a piece with its files and its run history
         * @description When a run is drawing the piece it is cancelled first and then the piece is deleted. `409` when the run did not stop in time: try again.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        options?: never;
        head?: never;
        /**
         * Changes the details of a piece
         * @description Changes the details sent among `title` (1 to 200 characters), `client`, `prompt` (at most 2000 characters), `world` and `hook` (one line each), and `device`, with the limits each has when a piece is created; nothing else changes. `null` or an empty text clears `prompt`, `world`, `hook`, `device` and `client`. `400` naming the field when it is not one of these (`fps`, `style`, `level` and the song cannot be changed this way), `422` for a value that is not valid, `404` for an unknown piece and `409` while a proposal of the piece is being written, and while it has a render in progress when `client` changes (the label is written in the piece's project too, which the shared listings read with `managed=all`).
         */
        patch: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["MusicPiecePatch"];
                };
            };
            responses: {
                /** @description The piece. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicPiece"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/design": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Sets the piece's design
         * @description Replaces the design after validating it (hexadecimal colors, typefaces from the list, modes, an accent with 3:1 contrast against the background of the modes in use, a concept of up to 200 characters) and checking that the saved script is still valid with it. A design set this way is marked as the user's (`edited`): a new song does not overwrite it. When the default mode or the modes changed and some pieces of the script carry a `mode` of their own that differs from the design's, the answer has a `notice` counting them (nothing is changed). `422` with the reason if it is not valid; `409` while it is being drawn.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["MusicDesign"];
                };
            };
            responses: {
                /** @description The saved design. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicDesignStored"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/script": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Sets the piece's script
         * @description Replaces the script after validating it whole: the pieces cover the song with no gaps or overlaps, each part is in the catalog and its parameters within their limits, the keyword and the word hit are words of their verses, and the stages use characters, poses, expressions and actions from the library and do not leave a character half out of frame (unless it enters or leaves). `422` with the piece and the reason if it is not valid; `409` while it is being drawn.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["MusicScript"];
                };
            };
            responses: {
                /** @description The saved script, with the advice about it (`verse_notes`). */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicScriptAnswer"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Builds the pages of a piece without saving anything
         * @description The pages the render would draw, each wrapped for a sandboxed frame (the virtual clock and the beat clock, and `postMessage({type:"seek", t})` to move it) with the song map cut to its piece. The body may carry a `design` and a `script`; they replace the saved ones for this call only. `422` with the same reason as `PUT /design` and `PUT /script` when one is not valid, and nothing is saved in any case. `?scenes=p1,p4` builds only those pieces (`422` for a name that is not a piece). Needs no Chrome and is allowed while the piece is being drawn. `replacements` lists the pieces whose part was swapped for the level; a saved script is drawn as it is, so it is empty today.
         */
        post: {
            parameters: {
                query?: {
                    /** @description Piece ids, separated by commas. */
                    scenes?: string;
                };
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        design?: components["schemas"]["MusicDesign"];
                        script?: components["schemas"]["MusicScript"];
                    };
                };
            };
            responses: {
                /** @description The pages. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicPiecePreview"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/frame": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A frame of the saved piece, drawn like the render
         * @description A PNG of the saved piece at second `t`, drawn with Chrome as the render draws it, to compare with a preview in the browser; not for scrubbing. `422` for a `t` that is not a number or is outside the piece (no browser is started); `503` when there is no Chrome. A 3D piece (`blender`) is drawn by Blender on the CPU at the piece's own second (small, few samples, about a second) and `503` then means Blender is not installed.
         */
        get: {
            parameters: {
                query: {
                    t: number;
                };
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The frame. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "image/png": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
                /** @description There is no Chrome. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/script/{piece}/blender": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * A model writes or changes the 3D scene of a piece of the script
         * @description The writer of `POST /api/projects/{id}/blender/descriptions` for a piece of the script: the model of the `motion_graphics` task writes the description of a scene as long as the piece `{piece}`, for the piece's frame, told the song's tempo (and how many seconds after the start the song's first beat falls) and the design's colours and fonts, and puts it in the script as the piece's `blender` (the piece stops being made from a part). With `revise` the stored description is shown to the model (`404` when the piece is not 3D); with `description` the one given is changed, so an editor that has not saved can work with what it holds; with `save: false` the script is left as it was and the description only answered. It is asked again with the problems up to 3 times (`422` with the last problems and the script untouched). `409` while the piece is being drawn or a proposal runs, `404` for an unknown piece or script piece, `503` without a model.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                    /** @description The id of the script piece. */
                    piece: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        idea: string;
                        revise?: boolean;
                        /** @description The description to change, instead of the stored one. */
                        description?: {
                            [key: string]: unknown;
                        };
                        provider?: string;
                        /** @default true */
                        save?: boolean;
                    };
                };
            };
            responses: {
                /** @description The piece. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            piece: components["schemas"]["MusicScriptPiece"];
                            /** @description The description with every key in seconds and every colour `#rrggbb`. */
                            resolved?: {
                                [key: string]: unknown;
                            };
                            provider: string;
                            model: string;
                            attempts: number;
                            saved: boolean;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description There is no model for the task. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/script/{piece}/blender/frame": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * One frame of a description of a 3D piece, given in the body
         * @description The preview of `POST /api/blender/preview` with the settings of the piece: the description in the body is checked like a hand-written one for a scene as long as the piece `{piece}`, with the song's tempo and design, and drawn at second `t` of the piece on the CPU. Nothing is stored. `400` naming each fault by its place in the JSON, `t` outside the piece or a width over 960; `503` when Blender is not installed.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                    piece: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        description: {
                            [key: string]: unknown;
                        };
                        /** @description The second of the piece (0 to its length). */
                        t: number;
                        width?: number;
                    };
                };
            };
            responses: {
                /** @description The frame. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "image/png": string;
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                /** @description Blender is not installed. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/models": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The 3D models of a piece
         * @description The files of the piece that its 3D pieces can place with objects of type `model`: the `.glb` models (`kind: model`, with their `clips`, `triangles` and `needs`, the names of the pictures they refer to) and the pictures their textures name (`kind: picture`), sorted by name. A server that has this lists `blender-models` in the `features` of `GET /api/music-motion/catalog`.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The files. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            models: {
                                name: string;
                                /** @enum {string} */
                                kind: "model" | "picture";
                                size: number;
                                /** @description Models only: the animations the file has (possibly none). */
                                clips?: string[];
                                /** @description Models only. */
                                triangles?: number;
                                /** @description Models only: the names of the pictures of the piece the file refers to; a script that places the model is refused while one is missing. */
                                needs?: string[];
                            }[];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        /**
         * Adds a model of the library to a piece
         * @description Copies the model `from` (`<pack>/<model>`) into the piece's models as `POST /api/projects/{id}/sources/model` does for a project (the pictures renamed `<pack>--<picture>`, what is already there reused, `409` for another file of the same name or while a render of the piece is queued or running; `400` for a `from` that is not `<pack>/<model>`, `404` for a pack that is not installed or a model it does not have).
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        from: string;
                        name?: string;
                    };
                };
            };
            responses: {
                /** @description It was already there. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ModelCopy"];
                    };
                };
                /** @description Copied. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ModelCopy"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                /** @description Another file has that name */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/models/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Uploads a 3D model, or a picture for its textures, to a piece
         * @description A raw body, up to 32 MiB, stored in the sources of the piece's project. `name` is a plain file name ending in `.glb` (binary glTF, read before it is stored: a file that is not a usable model is a `400` that says why and nothing is stored) or in `.png`, `.jpg`, `.jpeg` or `.webp` (what a model's textures name, found by their name). It never replaces a file (`409`) and a piece with a render queued or running refuses it with `409`; `.gltf`, `.fbx` and `.obj` are a `400` as any name that is not accepted.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                    name: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/octet-stream": string;
                };
            };
            responses: {
                /** @description Stored. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            name: string;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                /** @description The name exists or a render is queued or running. */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description The file is larger than 32 MiB. */
                413: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        /**
         * Removes a model or a picture of a piece
         * @description `404` when it is not there; `409` while a render is queued or running and when a 3D piece of the saved script places the model (or places a model that needs the picture), naming the piece.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Removed. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                /** @description A 3D piece of the script uses it */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/backgrounds": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The videos a piece keeps to put behind its pieces
         * @description The backgrounds of the piece, sorted by name: each with its length (`seconds`), size in pixels, frame rate, size on disk, where it came from (`source`: `upload` or `generation:<id>`) and `used_by`, the ids of the pieces of the **saved** script that play it behind them (an empty list for one no piece uses; it is never removed by itself, a dashboard can offer to delete it). A server that has this lists `video-background` in the `features` of `GET /api/music-motion/catalog`.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The backgrounds. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            backgrounds: {
                                name: string;
                                seconds: number;
                                width: number;
                                height: number;
                                fps: number;
                                size: number;
                                source: string;
                                used_by: string[];
                            }[];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        /**
         * Adds the video of a finished generation to a piece as a background
         * @description Copies the video of the generation `from` (`generation:<id>`, an id of `POST /api/generations`) into the piece as `name` (by default `<id>.mp4`). The copy is the piece's own: removing the generation does not change it. `404` for a generation that does not exist (or that is for adults on a server that does not show them), `409` for one that is not `done`, for a name that exists or while a render or a proposal of the piece is queued or running, `422` for a generation with no video or a `from` that is not `generation:<id>`, `400` for a name that is not accepted, `503` without ffprobe.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description `generation:<id>`. */
                        from: string;
                        /** @description A plain file name ending in `.mp4`, `.mov`, `.webm` or `.mkv`. */
                        name?: string;
                    };
                };
            };
            responses: {
                /** @description Copied. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicBackgroundMade"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                /** @description The generation is not done */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description The generation has no video */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description ffprobe is not installed. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/backgrounds/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Uploads a video to a piece as a background
         * @description A raw body, up to 256 MiB, stored in the sources of the piece's project after ffprobe has read it. `name` is a plain file name ending in `.mp4`, `.mov`, `.webm` or `.mkv` (letters, digits, `.`, `_` or `-`, up to 63 characters). It never replaces a file (`409`) and a piece with a render or a proposal queued or running refuses it with `409`; a body that ffprobe cannot read or that has no picture is a `422` and nothing is stored.
         */
        put: {
            parameters: {
                query?: {
                    /** @description `true` says the video is for adults: the piece becomes one. A server that does not keep content for adults answers `422` with the code `content_not_allowed`. */
                    adult?: boolean;
                };
                header?: never;
                path: {
                    id: string;
                    name: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/octet-stream": string;
                };
            };
            responses: {
                /** @description Stored. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicBackgroundMade"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                /** @description The name exists */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description The file is larger than 256 MiB. */
                413: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description The file cannot be read as a video */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description ffprobe is not installed. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        post?: never;
        /**
         * Removes a background of a piece
         * @description `404` when it is not there; `409` while a render or a proposal is queued or running and while a piece of the saved script plays it behind it (naming the pieces).
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Removed. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                /** @description A piece of the script plays it */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/backgrounds/{name}/file": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The video of a background, to play it
         * @description The file as it is stored, with its media type, an `ETag` and `Cache-Control: private`; `If-None-Match` is answered with `304` and a `Range` with `206`, so a `<video>` can seek. A dashboard plays it under the transparent page of the piece (`POST /api/music-motion/pieces/{id}/preview` gives this address as `url`). `?ticket=` is accepted (see `POST /api/auth/ticket`) because a media element cannot send headers.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Ticket from `POST /api/auth/ticket`, for clients that cannot send headers. */
                    ticket?: components["parameters"]["Ticket"];
                };
                header?: never;
                path: {
                    id: string;
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The video. */
                200: {
                    headers: {
                        ETag?: string;
                        [name: string]: unknown;
                    };
                    content: {
                        "video/mp4": string;
                    };
                };
                /** @description The part of the file the `Range` asked for. */
                206: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description The file has not changed since the `ETag` the caller has. */
                304: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/backgrounds/{name}/frame": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The picture of a clip at a second of the file
         * @description An `image/png` of the clip at `t` seconds of the file, `width` pixels wide (32 to 1920, default 640) and as tall as the clip's shape gives. `422` for `t` outside the file or a `width` that is not a whole number in range, `404` for a clip the piece does not keep, `503` without ffmpeg. `?ticket=` is accepted (an `<img>` cannot send headers).
         */
        get: {
            parameters: {
                query: {
                    t: number;
                    width?: number;
                    /** @description Ticket from `POST /api/auth/ticket`, for clients that cannot send headers. */
                    ticket?: components["parameters"]["Ticket"];
                };
                header?: never;
                path: {
                    id: string;
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The picture. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "image/png": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
                /** @description ffmpeg is not installed. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/backgrounds/{name}/thumbs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A strip of pictures of a clip, to draw it in the lane of the video track
         * @description One `image/png` with `count` pictures (2 to 60, default 12) side by side, evenly spaced over the file (the middle of each stretch), each `height` pixels high (16 to 240, default 60). `X-Frame-Count` and `X-Frame-Width` say how many there are and how wide each is. `422` for a value out of range, `404` for a clip the piece does not keep, `503` without ffmpeg. `?ticket=` is accepted.
         */
        get: {
            parameters: {
                query?: {
                    count?: number;
                    height?: number;
                    /** @description Ticket from `POST /api/auth/ticket`, for clients that cannot send headers. */
                    ticket?: components["parameters"]["Ticket"];
                };
                header?: never;
                path: {
                    id: string;
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The strip. */
                200: {
                    headers: {
                        "X-Frame-Count"?: number;
                        "X-Frame-Width"?: number;
                        [name: string]: unknown;
                    };
                    content: {
                        "image/png": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
                /** @description ffmpeg is not installed. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/video/split": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cuts an item of the video track in two
         * @description Replaces the item `item` of the script's `video` by two that touch at `at` (seconds of the song, strictly inside it): the second takes up the clip where the first stops, both keep the speed the whole had, and their ids are `<item>-a` and `<item>-b` unless `ids` gives two free ones. The whole script is validated and saved in one write and answered. `422` (the script untouched) for a cut outside the item or a script that would not be valid, `404` for an unknown item, `409` while the piece is rendering or proposing.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        item: string;
                        at: number;
                        ids?: string[];
                    };
                };
            };
            responses: {
                /** @description The script as saved. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicScript"];
                    };
                };
                400: components["responses"]["BadRequest"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/video/join": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Joins two touching items of the video track into one
         * @description Replaces the items `first` and `second` (next to each other, touching, playing the same clip at the same speed and the second taking up the file where the first stops) by one. The script is validated and saved in one write and answered. `422` (the script untouched) when they cannot be joined, `404` for an unknown item, `409` while the piece is rendering or proposing.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        first: string;
                        second: string;
                    };
                };
            };
            responses: {
                /** @description The script as saved. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicScript"];
                    };
                };
                400: components["responses"]["BadRequest"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/video/from-project": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Fills the video track with the clips of a videoclip project of the same song
         * @description `project` is a video project made by `POST /api/projects/{id}/songs/{track}/{variant}/chop/project` from the chop of the piece's own song, with its clips rendered (the generated pieces; a picture, a clip of yours or a page of typography is not a shot). Each clip is copied into the piece (named `<project>-<scene>.mp4`, the piece's own copy) and the track gets one item per clip, id = the scene (`p001a`), at the clip's place in the song, so the typography of the piece is drawn over the clips. An item with the same id is replaced, so the call can be repeated when the project is rendered again; the other items stay unless `replace` is true. The script is validated and saved in one write and answered as `PUT .../script` does: a piece of the script that touches an item must draw a part that goes over video (`422` names it). `422` too when the song has not been chopped, when the clips of some scenes are not made yet (they are named; nothing is changed), when the project makes no clips or when it was not made from this cut of the song (its clips do not add up to the pieces' lengths); `404` for an unknown project; `409` while the piece is rendering or proposing.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        project: string;
                        /** @description Clear the other items of the track first. */
                        replace?: boolean;
                    };
                };
            };
            responses: {
                /** @description The script as saved. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicScript"];
                    };
                };
                400: components["responses"]["BadRequest"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/library/characters": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists the characters of the library (the ones of the program and the user's)
         * @description Each with its `source` (`builtin` or `user`). `q` is searched in the name and the description without regard to case, `sort` is `name` (a `-` before it reverses it) and `limit` and `offset` take a page; with none of them it answers every one. `400` for a value that is not valid.
         */
        get: {
            parameters: {
                query?: {
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description The field to sort by, with a `-` before it for descending order. Each list names the fields it accepts; any other is a 400 that names them. Without it the list keeps the order it has. */
                    sort?: components["parameters"]["ListSort"];
                    /** @description A text searched, without regard to case, in the text fields the list names. It combines with the filters the list has. */
                    q?: components["parameters"]["ListQuery"];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The characters. With a page parameter the headers `X-Total-Count` and `Link` say how many match and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            characters: components["schemas"]["MusicCharacter"][];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /**
         * Adds a character of the user's
         * @description The body is `{manifest, files}`: the manifest (an object; its `name` is the name of the character) and the text of each drawing by file name. The drawing passes the checks the library applies to a folder (no script, `foreignObject` or event handler, nothing loaded from outside) and every file must be named by the manifest. `409` for a name that already is in the library, `422` with the problems for an item that is not valid, changing nothing.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["MusicLibraryItemPut"];
                };
            };
            responses: {
                /** @description Created; the character as `GET .../{name}` reads it. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicLibraryCharacter"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/library/characters/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Reads a character of the library with its drawings
         * @description The character as the server reads it, with the SVG of each pose. `404` for a name that is not in the library or is not a valid name.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The character. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicLibraryCharacter"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        /**
         * Replaces a character of the user's
         * @description The same body and checks as `POST`; the name of the manifest must be the one of the path. `403` for one that comes with the program, `404` for an unknown name, `422` with the problems for an item that is not valid, changing nothing.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["MusicLibraryItemPut"];
                };
            };
            responses: {
                /** @description Replaced. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicLibraryCharacter"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description The character comes with the program (`forbidden`). */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
            };
        };
        post?: never;
        /**
         * Deletes a character of the user's
         * @description `403` for one that comes with the program, `404` for an unknown name.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                /** @description The character comes with the program (`forbidden`). */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
                404: components["responses"]["NotFound"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/library/backgrounds": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists the backgrounds of the library (the ones of the program and the user's)
         * @description Each with its `source` (`builtin` or `user`). `q` is searched in the name and the description without regard to case, `sort` is `name` (a `-` before it reverses it) and `limit` and `offset` take a page; with none of them it answers every one. `400` for a value that is not valid.
         */
        get: {
            parameters: {
                query?: {
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description The field to sort by, with a `-` before it for descending order. Each list names the fields it accepts; any other is a 400 that names them. Without it the list keeps the order it has. */
                    sort?: components["parameters"]["ListSort"];
                    /** @description A text searched, without regard to case, in the text fields the list names. It combines with the filters the list has. */
                    q?: components["parameters"]["ListQuery"];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The backgrounds. With a page parameter the headers `X-Total-Count` and `Link` say how many match and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            backgrounds: components["schemas"]["MusicBackground"][];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /**
         * Adds a background of the user's
         * @description The body is `{manifest, files}`: the manifest (an object; its `name` is the name of the background) and the text of each drawing by file name. The drawing passes the checks the library applies to a folder (no script, `foreignObject` or event handler, nothing loaded from outside) and every file must be named by the manifest. `409` for a name that already is in the library, `422` with the problems for an item that is not valid, changing nothing.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["MusicLibraryItemPut"];
                };
            };
            responses: {
                /** @description Created; the background as `GET .../{name}` reads it. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicLibraryBackground"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/library/backgrounds/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Reads a background of the library with its drawing
         * @description `404` for a name that is not in the library or is not a valid name.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The background. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicLibraryBackground"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        /**
         * Replaces a background of the user's
         * @description The same body and checks as `POST`; the name of the manifest must be the one of the path. `403` for one that comes with the program, `404` for an unknown name, `422` with the problems for an item that is not valid, changing nothing.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["MusicLibraryItemPut"];
                };
            };
            responses: {
                /** @description Replaced. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicLibraryBackground"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description The background comes with the program (`forbidden`). */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
            };
        };
        post?: never;
        /**
         * Deletes a background of the user's
         * @description `403` for one that comes with the program, `404` for an unknown name.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                /** @description The background comes with the program (`forbidden`). */
                403: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
                404: components["responses"]["NotFound"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/review": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Grades the whole piece with the vision model, scene by scene and as a whole
         * @description In the background (`202`): for each script piece three frames of its page (near the start, at its first word, near the end) are graded against the scene rubric by the vision model of the `check` task, then one frame of each scene is tiled into a contact sheet and graded for consistency of type, palette and frame and for scenes that repeat a metaphor. Read it on the piece as `review` (`state` `running`, then `done` or `failed`). `409` while a proposal, a render, a batch of scenes or another review of this piece runs, or a run holds the memory a local vision model needs; `422` without a script; `503` without Chrome or a vision model. A server with it lists `review` in the `features` of `GET /api/music-motion/catalog`.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The review has started. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicPieceReview"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description Chrome or the vision model is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/scenes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Writes a scene for every script piece, in the background
         * @description One draft per script piece (or the ones in `script_pieces`), written one after the other with the same engine as `POST /part-drafts` with `scene` (so each has its previews and problems) and reported in the piece's `scenes` (`done` rises to `total`). `brief_mode` is `metaphor` (the default: the writer chooses the visual metaphor for what each verse means) or `literal` (it draws what the words say). `model`/`provider` as in the drafts. Nothing is approved: each draft is approved like any draft, or all at once with `POST /scenes/approve`. `202` with the batch. `409` while a proposal, a render or another batch of this piece runs, or a run holds the memory a local model needs; `422` without a script; `404` for a `script_pieces` id that is not in the script; `503` without Chrome or assistant. Listed as `scene` in the catalog's `features`.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        /** @description Script piece ids; empty writes every piece. */
                        script_pieces?: string[];
                        /**
                         * @description `failed` writes again just the script pieces that kept their earlier scene because no answer passed the checks (in the last batch or in an earlier one that this piece's batches did not write again), the ones in `script_pieces` among them when it is given. `422` when none kept one.
                         * @enum {string}
                         */
                        only?: "failed";
                        /**
                         * @default metaphor
                         * @enum {string}
                         */
                        brief_mode?: "metaphor" | "literal";
                        model?: string;
                        provider?: string;
                        /** @description As `review` in `POST /part-drafts`, passed to every draft of the batch. */
                        review?: boolean | {
                            min?: number;
                            attempts?: number;
                        };
                    };
                };
            };
            responses: {
                /** @description The batch has started. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicSceneBatch"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description Chrome or the assistant is missing. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        /**
         * Stops the batch after the draft it is writing
         * @description Answers `202` with the batch (`cancelled` once the current draft is finished); `404` when the piece has no batch.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The batch. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicSceneBatch"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/scenes/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Approves every ready scene of the batch and puts it in the script
         * @description Each `ready` draft of the batch is approved (it becomes a scene part, `scene-<short>-<n>`) and becomes the `part` of its script piece (its `params` and `animate` are cleared); the script is validated and saved as `PUT /script` does. Answers `200` with `approved` (script piece, part, draft), `not_approved` (the drafts that were not ready or failed the checks, with their state and reason; their script pieces keep their parts) and the saved `script`. `422` naming the script piece when the script changed since the batch started (a script piece is not the one its scene was written for, or is gone); `409` while the batch is still writing; `404` without a batch.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description What was approved. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            approved: {
                                script_piece?: string;
                                part?: string;
                                draft_id?: string;
                            }[];
                            not_approved: {
                                script_piece?: string;
                                draft_id?: string;
                                state?: string;
                                error?: string;
                            }[];
                            script: components["schemas"]["MusicScript"];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/propose": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Asks the assistant for a new design or script
         * @description With `what: design` it proposes a design from the style and the lyrics; with `what: script`, a script from the song map, the design, the level and the catalog. The assistant's answer is validated and, if it is not valid, it is asked again with the reason, up to 3 times; without an assistant, or if all 3 fail, the result comes from a fixed rule and `source` is `fallback` (it is not an error). Parts the level does not support are replaced by simpler ones and are reported in `replacements`. What is proposed is saved and replaces what was there. Every `fallback` carries its `fallback_reason`, and the answer names the `model`. `what: all`, and any proposal with `async: true`, answers `202` with the state and works in the background: read `proposal` in the piece until it is `done` or `failed`; while a run is queued or active it is `waiting` instead of falling back at once. A synchronous proposal falls back at once when a run holds the memory. The fixed rule does not read the `prompt`. `409` while another proposal of the piece is being written, and for an edit of the piece meanwhile.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["MusicProposeRequest"];
                };
            };
            responses: {
                /** @description What was proposed. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicProposeAnswer"];
                    };
                };
                /** @description Accepted; it is written in the background (`proposal` in the piece). */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicProposal"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/render": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Draws the piece
         * @description Validates the script, writes the piece's project (one scene per script piece, with its page and its song map, and the song as the soundtrack), launches its run on the usual queue and answers `202` with the run identifier and the time forecast. Scenes whose piece has not changed come from the cache. `409` if it is already being drawn, or with `reason: piece_song_missing` when the song file of the piece is no longer in its folder (make the piece again from the song in the library); `503` if there is no Chrome or Chromium.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Drawing started. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicRenderAnswer"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description There is no browser to draw with (`unavailable`). */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/transcribe": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Hears when each word of the piece's song is sung
         * @description Reads the song with Whisper word by word (on the CPU: about a third of the song's duration; the time of each word is the one Whisper computes for its tokens, with the confidence it has in it) and rebuilds the song map: each word of the written lyrics carries the time at which it is heard (the lyrics do not change: what is heard only sets the times; a word that Whisper hears differently or does not hear takes a time between its neighbours, inside the time where the voice is heard when the voice was separated), the verses keep their number and each section starts where its first word is sung; a heard word that starts within 60 ms of a beat is moved onto it. `song_map.words_estimated` becomes `false` and `song_map.words_source` says `heard` or, with the voice separated first, `heard-voice`. With the voice separator installed the voice is separated first (`separate`, `auto` by default: see `MusicSeparate`), and a kept stem is reused. If the user did not edit the script, it is rebuilt with the fixed rule; if they edited it, it is kept and `script_warning` says how many of its pieces end up more than a second from a boundary of the new sections. It does not change the design, the level, the style or the frames. Without words heard it returns the piece as it was, with `words_note`. `409` if a run is in progress (also the piece's own: Whisper and the separator need memory), or with `reason: piece_song_missing` when the song file of the piece is no longer in its folder (an old piece whose folder was emptied: delete it, or make it again from the song in the library; the message says it in words and a client should recognise it by the `reason`), `503` with the reason if Whisper is not installed or does not fit in memory (or, with `separate: true`, the separator), `404` if the piece does not exist, `422` for a `separate` that is not valid.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        separate?: components["schemas"]["MusicSeparate"];
                    };
                };
            };
            responses: {
                /** @description The piece with the rebuilt map. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicPiece"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
                /** @description Whisper failed to read the song (`internal`). */
                502: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
                /** @description Whisper is not installed or does not fit in memory, or the separator was required and cannot be used (`unavailable`, with the reason). */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/music-motion/pieces/{id}/words": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Moves words of the song map by hand
         * @description Moves the named words to the given times (seconds of the song; `index` is the position in `song_map.words`; a missing `end` keeps the word's length). Words are moved, never reordered: `422` for an unknown index, a word named twice, a time outside the song, a word that would last less than 0.05 s or one that would start before the word that precedes it or after the one that follows it (the moves of the same call count); nothing changes then. On success `song_map.words_source` is `edited`, the moved words say `heard: false` and `confidence: 0`, the sections start again where their first word is sung and the script follows the same rule as after hearing the words: one the user did not edit is proposed again from the new map, one they edited is kept and `script_warning` says how many of its pieces may need adjusting. The design, the level, the style and the frame rate do not change. The same body sent twice gives the same map. `409` while the piece is being drawn or a proposal is being written, `404` for an unknown piece.
         */
        patch: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["MusicWordsRequest"];
                };
            };
            responses: {
                /** @description The piece with the moved words. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["MusicPiece"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        trace?: never;
    };
    "/api/image-edits": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists the picture edits, most recent first
         * @description Each as `GET /api/image-edits/{id}` answers it. The list can be paged (`limit`, `offset`, `sort`) and kept to some clients (`client`); with no parameter it answers every picture edit. `400` for a value that is not valid.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Only the calls made by these clients (comma separated: names, `embedded` or `unknown`). */
                    client?: string;
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description `created_at` (newest first by default); a `-` before it reverses the order. */
                    sort?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The picture edits. With a page parameter the headers `X-Total-Count` and `Link` say how many there are and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ImageEdit"][];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /**
         * Retouches an image in a single call
         * @description Takes an image (the `image` part of a `multipart/form-data` request), a model, a prompt, an optional negative prompt, an optional strength and a number of variants; creates the retouch as a project of its own (hidden, like the generations), launches its run on the usual queue and answers `202`. An `img2img` model starts from the image with `strength` (default 0.6) and makes up to `max_variants` variants; an `instruction` one changes the image according to the text («put a red cap on the man»), keeping the image's shape, and does not accept `strength` or `negative_prompt`. `422` with the reason if the model does not accept the request (blank prompt, `strength` outside (0, 1], variants outside 1 up to what the model makes, a setting it does not take) and `503` if the model cannot be run now; in both cases nothing is created.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "multipart/form-data": {
                        /** @description The request JSON (`ImageEditRequest`). */
                        request: string;
                        /**
                         * Format: binary
                         * @description The image to retouch: png, jpg, jpeg or webp.
                         */
                        image: string;
                    };
                };
            };
            responses: {
                /** @description Retouch accepted. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ImageEdit"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                422: components["responses"]["Unprocessable"];
                /** @description The model cannot be run now (`unavailable`, with the reason). */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/image-edits/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * State, progress and results of a retouch
         * @description When done, `results` carries one image per variant with the seed that recreates it and its address (a read-only artifact).
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The retouch. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ImageEdit"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        /** Cancels and deletes a retouch with its files and its run history */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        options?: never;
        head?: never;
        /**
         * Changes the client label of an image edit
         * @description Sends `client` (a client name, `^[a-z0-9-]{1,32}$`, or `null` or an empty text to remove it: the label `unknown` applies again) and nothing else. The label is a visual category: it changes where the item says it came from, in the item, in the listings and in `GET /api/clients`, and nothing else. The runs already made keep the label they had. `400` for another field or a name that is not valid, `404` for an unknown item (or one for adults on a censored server), `409` while it has an active or queued run.
         */
        patch: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        client: string | null;
                    };
                };
            };
            responses: {
                /** @description The item with its new label. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ImageEdit"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        trace?: never;
    };
    "/api/video-edits/options": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Which tools can edit a video on this machine
         * @description Lists the tools in stable order (`scale`, `interpolate`, `reframe`, `remove-background`, `depth`, `extend`, `motion-control`), each with its identifier, name, description, `available`, the reason if it is not available, the settings it accepts (name, type, limits, default value) and whether it needs a reference image. A tool that lacks files, binaries or the vision service comes with `available: false` and the reason; the list never fails.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The tools. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["VideoEditOptions"];
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/video/history": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The generations and the video edits in one list, most recent first
         * @description One list, in one order, of what was made with video: the generations (`GET /api/generations`) and the video edits (`GET /api/video-edits`) together, newest first by `created_at` (the only sort), so that a screen pages, searches and filters it without reading two lists and merging them. Each item is the body its own route answers for it plus `kind` (`generation` or `video_edit`). `kind` keeps one of them, `client` keeps the calls of those clients and `q` is searched, without regard to case, in the prompt or the instruction each one was made from. `X-Total-Count` counts both kinds under the filters. What the server does not show (content for adults on a server that hides it) is left out and not counted. With no parameter it answers every record. `400` for a value that is not valid.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Only this kind: `generation` or `video_edit`. Any other: `400`. */
                    kind?: "generation" | "video_edit";
                    /** @description Only the calls made by these clients (comma separated: names, `embedded` or `unknown`). */
                    client?: string;
                    /** @description Searched, without regard to case, in the prompt of a generation and the instruction of an edit. */
                    q?: string;
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description `created_at` (newest first by default); a `-` before it reverses the order. */
                    sort?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The records. The headers `X-Total-Count` and `Link` say how many there are and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": ((components["schemas"]["Generation"] & {
                            /** @enum {string} */
                            kind: "generation";
                        }) | (components["schemas"]["VideoEdit"] & {
                            /** @enum {string} */
                            kind: "video_edit";
                        }))[];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/video-edits": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists the video edits, most recent first
         * @description Edits do not appear in `GET /api/projects`, nor in the storage or in the per-project statistics. The list can be paged (`limit`, `offset`, `sort`) and kept to some clients (`client`); with no parameter it answers every edit. `400` for a value that is not valid.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Only the calls made by these clients (comma separated: names, `embedded` or `unknown`). */
                    client?: string;
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description `created_at` (newest first by default); a `-` before it reverses the order. */
                    sort?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The edits. With a page parameter the headers `X-Total-Count` and `Link` say how many there are and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["VideoEdit"][];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /**
         * Edits a video in a single call
         * @description Takes a video (the `video` part), a tool with its settings, a reference image if the tool takes one (the `image` part) and an optional `client`; creates the edit as a project of its own (hidden), launches its run on the usual queue and answers `202` with the edit's identifier and the run's. `motion-control` can take, instead of `video`, the identifier of a motion from the library (`motion` in `request`); with both, with neither, with a motion that does not exist or is not `ready`, or with a `start` that leaves fewer than 33 frames, it is `422`. `422` also for a setting the tool does not accept (it says which), a file that is not a readable video, an image that is missing or extra; `503` with the reason if the tool cannot be run now. In no case is anything created. If another heavy process is running, the response carries the same warning as any run and the edit waits its turn.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "multipart/form-data": {
                        /** @description The request JSON (`VideoEditRequest`). */
                        request: string;
                        /**
                         * Format: binary
                         * @description The video: mp4, mov, webm or mkv. Required except in `motion-control` with `motion`.
                         */
                        video?: string;
                        /**
                         * Format: binary
                         * @description The reference image: png, jpg, jpeg or webp. Only if the tool takes one (`motion-control`), and then required.
                         */
                        image?: string;
                    };
                };
            };
            responses: {
                /** @description Edit accepted. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["VideoEdit"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                422: components["responses"]["Unprocessable"];
                /** @description The tool cannot be run now (`unavailable`, with the reason). */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/video-edits/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * State, progress and result of a video edit
         * @description When done, `result` carries the video's address (a read-only artifact) and what it has. If it failed, `error` says why and no partial result is offered.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The edit. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["VideoEdit"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        /** Cancels, if running, and deletes an edit with its files and its project */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        options?: never;
        head?: never;
        /**
         * Changes the client label of a video edit
         * @description Sends `client` (a client name, `^[a-z0-9-]{1,32}$`, or `null` or an empty text to remove it: the label `unknown` applies again) and nothing else. The label is a visual category: it changes where the item says it came from, in the item, in the listings and in `GET /api/clients`, and nothing else. The runs already made keep the label they had. `400` for another field or a name that is not valid, `404` for an unknown item (or one for adults on a censored server), `409` while it has an active or queued run.
         */
        patch: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        client: string | null;
                    };
                };
            };
            responses: {
                /** @description The item with its new label. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["VideoEdit"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        trace?: never;
    };
    "/api/motions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists the motion library
         * @description Short videos of people moving that `motion-control` can apply to any image. The library starts empty: the server ships no videos. The record of each motion is a row of the database; its control frames and its preview are files. The list can be paged and searched: `limit` and `offset`, `sort` = `created_at` (the default, the most recent first) or `title` (with a `-` for descending order), `q` in the title and the tags, and `state`; with a page parameter `X-Total-Count` and `Link` say how many there are in all. With none of them it answers every motion.
         */
        get: {
            parameters: {
                query?: {
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description `created_at` (the default, newest first) or `title`; a `-` before it reverses the order. */
                    sort?: string;
                    /** @description A text searched, without regard to case, in the text fields the list names. It combines with the filters the list has. */
                    q?: components["parameters"]["ListQuery"];
                    state?: "processing" | "ready" | "failed";
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The motions. With a page parameter the headers `X-Total-Count` and `Link` say how many there are and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Motion"][];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /**
         * Adds a motion from a video
         * @description Takes a video (`multipart/form-data`: the `request` part with optional `title` and `tags` and the `video` part, or in `request` the `source` address of a YouTube video (an `https` address, the only kind the sources of a project take too; anything else is `422`)), answers `202` with the motion in the `processing` state and prepares it in the background: its control frames (people's depth with the background in black, at 16 fps and 832x480) and its preview. It lasts at most 30 seconds and has at least one person; otherwise, `422` with the reason and nothing is saved.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "multipart/form-data": {
                        /** @description The request JSON (`MotionRequest`). */
                        request: string;
                        /**
                         * Format: binary
                         * @description The video; not needed if `request` carries `source`.
                         */
                        video?: string;
                    };
                };
            };
            responses: {
                /** @description Motion accepted, being prepared. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Motion"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                422: components["responses"]["Unprocessable"];
                /** @description The vision service is not available (`unavailable`, with the reason). */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/motions/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** A motion from the library */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The motion. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Motion"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        /** Removes a motion from the library */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        options?: never;
        head?: never;
        /**
         * Changes the title and the tags of a motion
         * @description Changes the `title` and the `tags` that are sent, with the limits they have when a motion is added (a title of up to 120 characters, up to 10 tags of up to 40); what is not sent stays. Any other field is `400`. It can be done while the motion is being prepared: the title and tags are kept.
         */
        patch: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        title?: string;
                        tags?: string[];
                    };
                };
            };
            responses: {
                /** @description The motion after the change. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Motion"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        trace?: never;
    };
    "/api/motions/{id}/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A motion's preview
         * @description Accepts `?ticket=` in place of the Authorization header, so a `<video>` element can play it.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Ticket from `POST /api/auth/ticket`, for clients that cannot send headers. */
                    ticket?: components["parameters"]["Ticket"];
                };
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description A small video with the source image. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "video/mp4": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models/availability": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Which model tasks can run now
         * @description For each routed task (`assistant`, `describe_image`, `describe_video`, `quality`, `motion_graphics`) it resolves the provider and says whether it can be used now: `{available, provider: {id, name, type}, reason?}`. `reason`: `unreachable` (no answer in 3 s), `no_models` (an Ollama with no chat model; embedding and reranker models do not count), `no_vision_model` (no model that reads images), `no_model` (an OpenAI-compatible provider without the task's model), `no_consent` (remote not accepted: it is not contacted) or `key_rejected` (its model list answers 401 or 403). It sends nothing from the user and loads no model. It is cached for 30 s on the server and discarded when settings, providers, keys or routing change. The interface hides the controls of an unavailable task.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Availability per task. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            tasks?: {
                                [key: string]: {
                                    available?: boolean;
                                    provider?: {
                                        id?: string;
                                        name?: string;
                                        /** @enum {string} */
                                        type?: "ollama" | "openai";
                                    };
                                    /** @enum {string} */
                                    reason?: "unreachable" | "no_models" | "no_vision_model" | "no_model" | "no_consent" | "key_rejected";
                                };
                            };
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/describe": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Describes an image or a video uploaded to `sources/` and returns the prompt that would draw it
         * @description Reads the file with a local Ollama vision model (nothing leaves the machine) and writes a prompt in English. For a video, 4 to 8 frames are extracted, described and merged into an image prompt and a motion prompt. The file is only read: it reaches no generator. Before returning anything the age of each person is checked (every frame, in a video): if anyone is or looks under 18, or it cannot be confirmed, the response is `describe_minor`, there is no prompt and the file is deleted from `sources/`. The application adds no further filters: if it is the model itself that refuses or does not describe, the response is `describe_refused` and the message names the other installed vision models. It is rejected while an execution is queued or active.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        project: string;
                        /** @description Name of an image (png, jpg, webp) or a video (mp4, mov, webm, mkv, avi) among the project's sources. */
                        source: string;
                        /** @description An installed vision model (see `GET /api/describe/models`); empty = `gemma4:26b`, or the first installed. */
                        model?: string;
                        /** @description Without `model`: use the most detailed model, if there is one (only the private edition has one; it is ignored in the public one). */
                        detail?: boolean;
                        /** @description Videos only: describe one shot per scene (`shots`) instead of a single prompt. Cuts are found with ffmpeg; shots shorter than 1.5 s are merged with the previous one and there are at most 12. An image ignores it. */
                        split?: boolean;
                        /** @description A provider that replaces the task's routing for this call only (the retry after a refusal); if remote it requires consent. There is never an automatic switch. */
                        provider?: string;
                    };
                };
            };
            responses: {
                /** @description Description. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            prompt?: string;
                            /** @description Videos only: motion prompt of about 25 words (may be missing). */
                            motion?: string;
                            /** @description The model that described. */
                            model?: string;
                            /** @enum {string} */
                            kind?: "image" | "video";
                            frames?: number;
                            /** @description The id of the provider that described. */
                            provider?: string;
                            /** @description Only with `split` on a video: one element per shot, in order (a video without cuts gives one that covers everything). `prompt` is the first one's. */
                            shots?: {
                                /** @description Second at which the shot starts. */
                                start?: number;
                                end?: number;
                                prompt?: string;
                                /** @description Motion of about 25 words (may be missing). */
                                motion?: string;
                            }[];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                /** @description `describe_refused` (the model refused or did not describe; the error body adds `provider` and `alternatives: [{provider, name, model}]` with other models of the same provider and the other providers with a vision model, to retry with `provider`) or `describe_minor` (a person is or looks under 18, or their age could not be confirmed; the file was deleted). */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
                /** @description Ollama is not responding, the model is not installed or there is not enough memory. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/describe/models": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Vision models installed in Ollama that the describe step can use
         * @description `default` is the one used without `model` (`gemma4:26b`, or the first installed); `detail` is the most detailed model if installed (private edition only), empty if not. `fits` says whether it passes the memory rule (its size times 1.3 plus 4 GiB) with the memory free now.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Vision models, from smallest to largest. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            default?: string;
                            detail?: string;
                            models?: {
                                name?: string;
                                /** Format: int64 */
                                size_bytes?: number;
                                fits?: boolean;
                            }[];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                /** @description Ollama is not responding. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/assets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Installed files by type (models, voices, LoRA, video, music, adapters)
         * @description The `adapter` type (music LoRA adapters, in `models/music/adapters/`) lists each adapter once, whether it is a `.safetensors` file or a folder with `adapter_model.safetensors` and `adapter_config.json`, with the total size of its files.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Inventory. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            kinds?: {
                                kind?: string;
                                dir?: string;
                                extensions?: string[];
                                note?: string;
                                assets?: {
                                    name?: string;
                                    size?: number;
                                }[];
                            }[];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/assets/catalog": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Recommended catalog, with whether each entry is installed
         * @description An entry of a model that is not used for adult content (Krea 2 and its fine-tunes, Ideogram 4.6) has `no_adult: true`. An entry under a licence that needs the person's explicit acceptance has `licence_id` and `licence` (`LicenceTerms`, with `id` and `accepted`): `POST /api/downloads` with that entry needs `accept_licence`. Adapter entries (`kind: adapter`) name their files as `<folder>/<file>` (a single level). Music entries (`kind: music`) are packages of four files with `role` `lm`, `text_encoder`, `dit` and `vae` that are installed in `models/music/`; the supporting ones are shared between packages.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Catalog entries. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            entries?: {
                                [key: string]: unknown;
                            }[];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/assets/{kind}/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Deletes an installed file */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    kind: "model" | "voice" | "lora" | "video" | "music" | "adapter";
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/civitai/resolve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Files of a Civitai model version
         * @description Only the private edition has Civitai downloads; the public edition answers `404` here.
         */
        get: {
            parameters: {
                query: {
                    /** @description URL of the model on Civitai. */
                    ref: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Model, version and available files. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            [key: string]: unknown;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                422: components["responses"]["Unprocessable"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/tokens/{service}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Saves the download key for Hugging Face or Civitai
         * @description The key is never returned in any response. The `civitai` service exists only in the private edition; the public edition answers `404` for it.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    service: components["parameters"]["TokenService"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        token: string;
                    };
                };
            };
            responses: {
                /** @description Saved. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        post?: never;
        /**
         * Deletes the saved key
         * @description 409 if there is no file and the key comes from an environment variable.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    service: components["parameters"]["TokenService"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted (also if there was none). */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/packs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The packs of 3D models the server knows and the ones a person imported
         * @description The list that ships with the server (only CC0 packs, each with the hash of the version that was checked) and the packs imported by the person, with their `state` (`available`, `installing`, `installed`, `failed` with its `error`), their size and, when installed, how many models they have. A pack that is being installed has its `progress`.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The packs. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            packs: components["schemas"]["ModelPack"][];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/packs/import": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Imports a pack from a zip the person has
         * @description The body is the zip (`application/zip`, up to 200 MB). It is unpacked with the safety rules of an install (no links, no paths that leave the folder, at most 5,000 entries and 1 GB unpacked) and keeps only what a library uses. `licence` says what the pack allows and is required: the server keeps it and shows it with each model, and does not judge it. A pack with no `.glb` is a `422`; an `id` already in use is a `409`.
         */
        post: {
            parameters: {
                query: {
                    id: string;
                    licence: string;
                    name?: string;
                    author?: string;
                    source_url?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/zip": string;
                };
            };
            responses: {
                /** @description Installed. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ModelPack"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
                /** @description The zip is larger than 200 MB. */
                413: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/packs/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One pack */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The pack. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ModelPack"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        /**
         * Removes an installed or imported pack
         * @description Its files and its models leave the library; a pack of the list goes back to `available`. A project or piece that copied one of its models keeps it. `409` while it is being installed (cancel it first).
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Removed. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/packs/{id}/install": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Installs a pack of the list
         * @description Queues the download from the host of the pack's page only, checks the SHA-256 of the zip and the words of its licence text against the version that was checked, unpacks it safely and indexes its models. Answers `202` with the pack in state `installing`; ask `GET /api/models3d/packs/{id}` for its `progress`. A pack that changed, a page that no longer gives its download or a failure ends the pack in state `failed` with the reason and no file left behind. `409` for a pack that is installed or being installed; `404` for one that is not in the list.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Queued. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ModelPack"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/packs/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cancels the install of a pack
         * @description The pack goes back to `available` and nothing is left behind. `409` when it is not being installed.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Cancelled. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ModelPack"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/models": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The models of the installed packs
         * @description Each with its `clips`, `triangles` and `needs` (read from the file), the `tags` of its pack and of the words of its name, the `licence` and `author` of its pack and whether the licence asks for `attribution`. `q` is searched in the name and the tags without regard to case; `has_clips=true` leaves out the ones with no animation; `limit` and `offset` take a page (`X-Total-Count` and `Link` say where the others are). Add one to a project with `POST /api/projects/{id}/sources/model` or to a piece with `POST /api/music-motion/pieces/{id}/models`.
         */
        get: {
            parameters: {
                query?: {
                    pack?: string;
                    q?: string;
                    tag?: string;
                    has_clips?: boolean;
                    /** @description Where the model comes from: `catalog` (a pack of the catalog), `user` (an imported one) or `generated` (made by an engine here). */
                    source?: "catalog" | "user" | "generated";
                    /** @description Only the generated models made by this engine. */
                    engine?: "triposr" | "sf3d";
                    /** @description Only the generated models that this project (or generation) made. */
                    project?: string;
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The models. A model marked `adult` is left out by a server that does not show content for adults (its detail and thumbnail are `404` there). */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            models: components["schemas"]["LibraryModel"][];
                            total: number;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/models/{pack}/{name}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One model of the library */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    pack: string;
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The model. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["LibraryModel"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/models/{pack}/{name}/thumbnail": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A small picture of a model
         * @description The pack's own preview picture when it has one; otherwise one 256-pixel frame drawn by Blender on the CPU and kept, so it is drawn once. `503` with how to install Blender when the pack has no preview and Blender is missing. For an `<img>`, which cannot send headers, `?ticket=` is accepted (see `POST /api/auth/ticket`).
         */
        get: {
            parameters: {
                query?: {
                    /** @description Ticket from `POST /api/auth/ticket`, for clients that cannot send headers. */
                    ticket?: components["parameters"]["Ticket"];
                };
                header?: never;
                path: {
                    pack: string;
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The picture. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "image/png": string;
                        "image/jpeg": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                /** @description The model has no preview picture and Blender is not installed. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/models/{pack}/{name}/file": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The binary glTF of a model
         * @description The `.glb` of a model of the library as it is stored, for a viewer or a download (the library refuses a `.glb` that is not a usable binary glTF; the pictures a model `needs` are not part of the answer). The answer carries an `ETag` and `Cache-Control: private`; `If-None-Match` is answered with `304` and a `Range` with `206`. `404` for a model that is not in the library (or is for adults on a server that does not show them). For a viewer in a plain tag or an `<a download>`, which cannot send headers, `?ticket=` is accepted (see `POST /api/auth/ticket`).
         */
        get: {
            parameters: {
                query?: {
                    /** @description Ticket from `POST /api/auth/ticket`, for clients that cannot send headers. */
                    ticket?: components["parameters"]["Ticket"];
                };
                header?: never;
                path: {
                    pack: string;
                    name: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The model. */
                200: {
                    headers: {
                        ETag?: string;
                        [name: string]: unknown;
                    };
                    content: {
                        "model/gltf-binary": string;
                    };
                };
                /** @description The part of the file the `Range` asked for. */
                206: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                /** @description The model has not changed since the `ETag` the caller has. */
                304: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/engines": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The engines that make a 3D model from a picture and whether each can be used now
         * @description `triposr` (TripoSR, MIT licence; the default) and `sf3d` (Stable Fast 3D, Stability AI Community License), run by an optional service: its own .NET service (the default) or the one container of `docker/model3d` (`model3d_backend`), or one that `MODEL3D_HOST` names. Each is `available`, or has a `reason` and a `detail`: `no_service`, `no_docker`, `no_image`, `no_gpu_runtime`, `no_weights`, `no_gpu`, `not_running` (everything is there but the service or container is stopped), `unreachable`, `not_built` (the image was built without that engine), and for `sf3d` also `key_missing` (no Hugging Face key is saved), `key_rejected` (Hugging Face does not know the saved key) and `licence_not_accepted` (Hugging Face refuses the key for the repository: the detail names it and says its licence has to be accepted there with the account of the key). It starts nothing. `503` when this server has no 3D service. The server never accepts a licence, creates an account or asks for a key on anyone's behalf: it only says what is missing.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Each engine. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            engines: {
                                [key: string]: components["schemas"]["EngineAvailability"];
                            };
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                /** @description This server has no 3D service set up. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/engines/{engine}/start": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Start the service of a 3D engine (its .NET service or the container)
         * @description Starts the engine's service (the .NET service on a free port of loopback, or the container when `model3d_backend` is `docker`, where the two engines are the one container) on the card with most free memory and waits in the background for it to be ready (watch `GET /api/models3d/engines`). `200` with its state (also when it already runs); `409` with the `reason` of the engine when it cannot be used yet (anything but `not_running`), and when the service is an external one (`MODEL3D_HOST`), which is managed where it runs; `404` for an unknown engine.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    engine: "triposr" | "sf3d";
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The container. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            container?: components["schemas"]["ContainerState"];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                /** @description This server has no 3D service set up. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/engines/{engine}/stop": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Stop the service of a 3D engine (its .NET service or the container)
         * @description Stops the engine's service, or removes the container on the `docker` backend (not an error when there is none). `409` for an external service and while a run is making 3D models; `404` for an unknown engine.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    engine: "triposr" | "sf3d";
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The container. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            container?: components["schemas"]["ContainerState"];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                /** @description This server has no 3D service set up. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/engines/{engine}/install": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Plan or start the install of what an engine lacks, for one backend
         * @description What an engine needs depends on how it runs (`model3d_backend`): the `dotnet` backend (the default) is the **service** (`scripts/get-services.sh --only <engine>`) and the **weights**, downloaded by this server with no Docker (`sf3d` adds `sf3d/160_tets.npz`, which only its service reads, and uses the saved Hugging Face key for its two gated files); the `docker` backend (the optional fallback) is the **image** (`docker build` of `docker/model3d`, TripoSR only) and the **weights**, fetched by `fetch.py` inside the image (`sf3d`'s use the saved Hugging Face key, handed to the container by its environment and never in an argument). `backend` names the one to install for, so the container can be installed before it is chosen (default: the one in use); `parts` picks among `service`, `image` and `weights` (empty: everything missing, in that order). **Without `confirm`** it answers the plan (`200`): the backend, the parts it would run, the weight files that are missing, their approximate size, the licence they come under, whether they are `gated` and the room on the disk. It changes nothing. **With `confirm: true`** it starts a job (`202`); follow it at `GET /api/models3d/installs/{id}`. `409` when nothing is missing, while another install runs, and for an external service; `422` with the `reason` when it cannot be done that way (`no_service` without .NET, `no_docker`, `no_gpu_runtime`, `not_built`, an image of `sf3d` that is not built, a part the backend does not have, and `key_missing`, `key_rejected` or `licence_not_accepted` for `sf3d`) or `no_disk`. **An engine whose licence has conditions** (`sf3d`: the plan's `licence.id` is `stability-community`) is never installed on the strength of `confirm` alone: the request has to carry `accept_licence` with that id, which a client sends only after the person read the licence and agreed. Without it the answer is `400` with the reason `licence_acceptance_required` that names the licence and its address (not `licence_not_accepted`, which says Hugging Face refuses the key because its account has not accepted the licence there: that is the person's own step on huggingface.co). With it the acceptance is recorded in the settings (the licence, the date and `client`) and the job starts; `licence.accepted` of the plan says it was recorded. The server never accepts a licence for anyone: there is no default and no setting that does.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    engine: "triposr" | "sf3d";
                };
                cookie?: never;
            };
            requestBody?: {
                content: {
                    "application/json": {
                        /**
                         * @description The way to install for (default: the one the engine runs on now).
                         * @enum {string}
                         */
                        backend?: "dotnet" | "docker";
                        /** @description Only these parts (default: all that are missing). */
                        parts?: ("service" | "image" | "weights")[];
                        /** @description The person read the plan, including the licence: start the job. */
                        confirm?: boolean;
                        /** @description The `licence.id` of the plan (`stability-community`), sent only after the person agreed to that licence. Required with `confirm` where the plan's licence has an `id`. */
                        accept_licence?: string;
                        /** @description A label for the dashboard that sends the acceptance, kept with its record. */
                        client?: string;
                    };
                };
            };
            responses: {
                /** @description The plan (no `confirm`). */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            plan: components["schemas"]["Model3DInstallPlan"];
                        };
                    };
                };
                /** @description The job. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            install: components["schemas"]["Model3DInstall"];
                        };
                    };
                };
                /** @description The body is not valid, or `confirm` came without the `accept_licence` that the engine's licence needs (`reason: licence_acceptance_required`). */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
                /** @description The engine cannot be installed now (`reason`) or the disk has no room (`no_disk`). */
                422: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
                /** @description This server has no 3D service set up. */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/installs/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One download of weights */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The job, with the last lines of what it printed. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Model3DInstall"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/installs/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cancel a download of weights
         * @description `409` when it is not running.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The job, `cancelled`. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Model3DInstall"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/generations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lists the generations of 3D models, most recent first
         * @description A generation is a hidden project (`api-m3d-…`, kind `model_generation`) in the mode `models3d` with one entry. It does not appear in `GET /api/projects` without `managed=include`. The list can be paged (`limit`, `offset`, `sort` = `created_at`, newest first by default) and kept to some clients (`client`); with no parameter it answers every generation. `400` for a value that is not valid.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Only the calls made by these clients (comma separated: names, `embedded` or `unknown`). */
                    client?: string;
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description `created_at` (newest first by default); a `-` before it reverses the order. */
                    sort?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The generations. With a page parameter the headers `X-Total-Count` and `Link` say how many there are and where the other pages are. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ModelGeneration"][];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /**
         * Makes a 3D model in a single call
         * @description Takes a `prompt` (the server draws the picture with the best image model installed here and makes the model from it) or a picture (`multipart/form-data` with the `image` part: `.png`, `.jpg`, `.jpeg` or `.webp`, up to 20 MB, and the other fields as text), with the optional `engine` (`triposr`, the default, or `sf3d`), `detail` (`low`, `normal`, `high`), `name` (a plain lower-case name; one is made from the prompt when it is absent), `client` and `adult`. It makes the project of the generation, launches its run on the usual queue and answers `202` at once; the model is added to the pack `generated` of the library when the run ends. `400` naming the field for a prompt and a picture together, neither, an empty or longer than 1000 characters prompt, an unknown engine or detail, a name or a client that is not valid; `413` for a picture over 20 MB; `422` with `content_not_allowed` for `adult: true` on a server that does not keep content for adults; `503` (`unavailable`, with the engine's `reason`) when the engine cannot be used now (`not_running`, `no_weights`, `key_missing`, ...) or, for a prompt, when no image model is installed (`no_image_model`). In no case is anything created.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": components["schemas"]["ModelGenerationRequest"];
                    "multipart/form-data": {
                        /**
                         * Format: binary
                         * @description The picture the model is made from; then no `prompt`.
                         */
                        image?: string;
                        prompt?: string;
                        /** @enum {string} */
                        engine?: "triposr" | "sf3d";
                        /** @enum {string} */
                        detail?: "low" | "normal" | "high";
                        name?: string;
                        client?: string;
                        /** @enum {string} */
                        adult?: "true" | "false";
                    };
                };
            };
            responses: {
                /** @description Generation accepted. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ModelGeneration"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                /** @description The picture is larger than 20 MB. */
                413: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
                422: components["responses"]["Unprocessable"];
                /** @description The engine, or the image model of a prompt, cannot be used now (`unavailable`, with the reason). */
                503: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["Error"];
                    };
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/models3d/generations/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * State, step and model of a generation
         * @description `state` is `queued`, `running`, `done`, `failed` or `cancelled`; while it runs `step` says `picture` (the picture of the prompt) or `model`; when `done`, `model` is the `<pack>/<name>` in the library (see `GET /api/models3d/models/{pack}/{name}`). If it failed, `error` says why.
         */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The generation. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ModelGeneration"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        /**
         * Deletes a generation with its project, not the model it made
         * @description Cancels the run if it is going. The model stays in the library: remove it there.
         */
        delete: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Deleted. */
                204: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        options?: never;
        head?: never;
        /**
         * Changes the client label of a model generation
         * @description Sends `client` (a client name, `^[a-z0-9-]{1,32}$`, or `null` or an empty text to remove it: the label `unknown` applies again) and nothing else. The label is a visual category: it changes where the item says it came from, in the item, in the listings and in `GET /api/clients`, and nothing else. The runs already made keep the label they had. `400` for another field or a name that is not valid, `404` for an unknown item (or one for adults on a censored server), `409` while it has an active or queued run.
         */
        patch: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        client: string | null;
                    };
                };
            };
            responses: {
                /** @description The item with its new label. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ModelGeneration"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        trace?: never;
    };
    "/api/models3d/generations/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Stops a generation that is queued or running
         * @description `409` when it is already `done`, `failed` or `cancelled`.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    id: string;
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The generation, `cancelled`. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ModelGeneration"];
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/projects/{id}/sources/model": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Adds a model of the library to a project's sources
         * @description Copies the model `from` (`<pack>/<model>`) as `<model>.glb` (or `name`) and the pictures it needs as `<pack>--<picture>`, with the addresses inside the copy rewritten to match, so that two packs that call their texture the same never collide. What is already there with the same content is reused (`200` when nothing was written); another file of the same name is a `409` and nothing is written. `from` that is not `<pack>/<model>` is a `400`; a pack that is not installed, or a model it does not have, is a `404`. From then on it is an ordinary source (`kind: model`), independent of the library.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Project identifier. */
                    id: components["parameters"]["ProjectId"];
                };
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description `<pack>/<model>` of the library. */
                        from: string;
                        /** @description A plain file name ending in `.glb`; the model's own by default. */
                        name?: string;
                    };
                };
            };
            responses: {
                /** @description It was already there. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ModelCopy"];
                    };
                };
                /** @description Copied. */
                201: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["ModelCopy"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                /** @description Another file has that name */
                409: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/downloads": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Recent downloads, newest first */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description List of downloads. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            downloads?: components["schemas"]["Download"][];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        /** Queues a download (direct URL, Hugging Face or catalog entry) */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @enum {string} */
                        kind?: "model" | "voice" | "lora" | "video" | "music" | "adapter";
                        url?: string;
                        repo?: string;
                        file?: string;
                        /** @default main */
                        revision?: string;
                        /** @description Id of a catalog entry. */
                        id?: string;
                        name?: string;
                        overwrite?: boolean;
                        /** @description The `licence.id` of the catalog entry (`licence_id`), sent only after the person agreed to that licence. An entry whose licence has an `id` (Ideogram 4.6 dev, the Anime2Realism LoRA of MiniMax H3) is refused with `reason: licence_acceptance_required` until the request carries it; the server records the acceptance and never makes it for anyone. */
                        accept_licence?: string;
                        /** @description Label of the client that sends the acceptance (kept with it). */
                        client?: string;
                    };
                };
            };
            responses: {
                /** @description Download queued. */
                202: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            download?: components["schemas"]["Download"];
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
                409: components["responses"]["Conflict"];
                422: components["responses"]["Unprocessable"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/downloads/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** A download */
        get: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Download identifier. */
                    id: components["parameters"]["DownloadId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The download. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            download?: components["schemas"]["Download"];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/downloads/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cancels a queued or in-progress download */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path: {
                    /** @description Download identifier. */
                    id: components["parameters"]["DownloadId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Download cancelled. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            download?: components["schemas"]["Download"];
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
                409: components["responses"]["Conflict"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/licences/{id}/accept": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Records the acceptance of a licence without installing anything
         * @description For a model that is already on disk whose licence was never accepted here (an import of a file that carries a recipe names it with `state: licence`).
         *     The body carries the licence's id as `accept_licence`, sent only after the person read the licence; the server never accepts for anyone. Repeating it
         *     keeps the first record. `404` for an id no catalog entry asks to accept.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        /** @description The licence id of the path. */
                        accept_licence: string;
                        /** @description The label of the client that sends it (64 characters at most). */
                        client?: string;
                    };
                };
            };
            responses: {
                /** @description Accepted (now or before). */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            licence?: {
                                id?: string;
                                accepted?: boolean;
                                acceptance?: {
                                    /** Format: date-time */
                                    at?: string;
                                    client?: string;
                                    version?: string;
                                };
                            };
                        };
                    };
                };
                /** @description `accept_licence` is missing or is not the id of the path (`reason: licence_acceptance_required`). */
                400: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content?: never;
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/usage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * What the calls to the language models add up to
         * @description Every call Veritmo makes to a language model (local Ollama or a provider with a key) is counted, never its text: the task, the provider, the model, the
         *     tokens in, cached and out (characters / 4, marked `estimated`, when a provider reports none), the time, the result and the project and job it belongs to.
         *     A local call costs 0; a remote one costs what the provider says it did (OpenRouter) or what the dated price table gives for its model
         *     (`PUT /api/usage/prices` sets prices), and a remote model without a price has `cost_usd: null` and is listed in `without_price`. `compression` is what
         *     it shrank: the tokens saved and, for the calls that went to a paid model, the money saved at that model's input price. A server that
         *     hides adult content leaves out the calls of the projects it hides.
         */
        get: {
            parameters: {
                query?: {
                    /** @description First day (YYYY-MM-DD), included. */
                    from?: string;
                    /** @description Last day (YYYY-MM-DD), included. */
                    to?: string;
                    project?: string;
                    /** @description The id of a provider (`ollama` is the built-in one). */
                    provider?: string;
                    /** @description `true`: only remote providers; `false`: only this machine's. */
                    remote?: boolean;
                    model?: string;
                    /** @description `assistant`, `describe_image`, `describe_video`, `quality`, `motion_graphics`, `provider_test` or `other`. */
                    task?: string;
                    group?: "day" | "provider" | "model" | "task" | "project";
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The report. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            from?: string;
                            to?: string;
                            group?: string;
                            totals: components["schemas"]["UsageTotals"];
                            groups: (components["schemas"]["UsageTotals"] & {
                                key: string;
                                /** @description The provider's name, when the key is its id. */
                                label?: string;
                            })[];
                            without_price: {
                                model?: string;
                                provider_id?: string;
                                calls?: number;
                            }[];
                            compression: components["schemas"]["UsageCompression"] & {
                                /** @description The address of the compression service's own statistics, when it is on (Veritmo links to them and does not copy them). */
                                service_stats?: string;
                                by_engine?: components["schemas"]["UsageCompressionGroup"][];
                                by_result?: components["schemas"]["UsageCompressionGroup"][];
                            };
                            /** @description No call went to a remote provider: everything was free, only tokens and time are worth showing. */
                            all_local: boolean;
                            /** @description The date of the price table that ships with the program. */
                            prices_as_of: string;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        /**
         * Forgets the old usage
         * @description Deletes the calls and the compressions made before a day (the day itself stays).
         */
        delete: {
            parameters: {
                query: {
                    before: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description How many calls were deleted. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            deleted?: number;
                        };
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/usage/export.csv": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The usage as a CSV, one row per call
         * @description Same filters as `GET /api/usage`. The columns are `time, task, provider, provider_name, remote, model, tokens_in, tokens_cached, tokens_out, estimated, duration_ms, result, cost_usd, cost_source, project, job, device, calls`; no prompt or answer is in it. A call older than a year is one row per day (`calls` says how many).
         */
        get: {
            parameters: {
                query?: {
                    from?: string;
                    to?: string;
                    project?: string;
                    provider?: string;
                    remote?: boolean;
                    model?: string;
                    task?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The file. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/csv": string;
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/usage/prices": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The prices the cost of a remote call is computed with
         * @description With any of `limit`, `offset`, `sort` and `q`, `effective` is a page of the table in use (`X-Total-Count` and `Link` say how many match and where
         *     the other pages are), `defaults` is not repeated (it is empty: ask with no parameters for the shipped table) and `overrides`, the person's own, come
         *     whole. With none of them the answer is the whole view, as it always was.
         *     USD per million tokens. `defaults` is the table that ships with the program (dated `as_of`: check it against the provider's page), `overrides` what the person set and `effective` what is used.
         */
        get: {
            parameters: {
                query?: {
                    /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
                    limit?: components["parameters"]["ListLimit"];
                    /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
                    offset?: components["parameters"]["ListOffset"];
                    /** @description `model` (default) or `provider`, with `-` before it for descending order. */
                    sort?: string;
                    /** @description Searched in the model and the provider, without regard to case. */
                    q?: string;
                };
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description The prices. */
                200: {
                    headers: {
                        "X-Total-Count": components["headers"]["XTotalCount"];
                        Link: components["headers"]["Link"];
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["UsagePrices"];
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        /**
         * Sets the prices of the models
         * @description Replaces the prices the person set (an empty list goes back to the shipped table). The calls already recorded keep their cost; `POST /api/usage/recalculate` changes it on purpose.
         */
        put: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody: {
                content: {
                    "application/json": {
                        prices: {
                            model: string;
                            provider?: string;
                            input: number;
                            /** @description Absent or 0: the input price. */
                            cached_input?: number;
                            output: number;
                            source?: string;
                        }[];
                    };
                };
            };
            responses: {
                /** @description The prices now in use. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": components["schemas"]["UsagePrices"];
                    };
                };
                400: components["responses"]["BadRequest"];
                401: components["responses"]["Unauthorized"];
            };
        };
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/usage/recalculate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Computes the cost of the recorded calls again at the prices in use
         * @description Only the remote calls whose cost came from the price table or was missing; never one the provider reported.
         */
        post: {
            parameters: {
                query?: never;
                header?: never;
                path?: never;
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description How many calls changed. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "application/json": {
                            recalculated?: number;
                        };
                    };
                };
                401: components["responses"]["Unauthorized"];
            };
        };
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/downloads/{id}/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Live download progress (SSE)
         * @description For `EventSource`, not for a one-off request. Events
         *     `download-state`, `progress` and `stream-end`. With a token use `?ticket=`.
         */
        get: {
            parameters: {
                query?: {
                    /** @description Ticket from `POST /api/auth/ticket`, for clients that cannot send headers. */
                    ticket?: components["parameters"]["Ticket"];
                };
                header?: never;
                path: {
                    /** @description Download identifier. */
                    id: components["parameters"]["DownloadId"];
                };
                cookie?: never;
            };
            requestBody?: never;
            responses: {
                /** @description Event stream. */
                200: {
                    headers: {
                        [name: string]: unknown;
                    };
                    content: {
                        "text/event-stream": string;
                    };
                };
                401: components["responses"]["Unauthorized"];
                404: components["responses"]["NotFound"];
            };
        };
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /** @description What to do to get what an opened file needs (see `POST /api/import/file`). */
        InstallPlan: {
            install: {
                /** @enum {string} */
                kind: "model" | "component";
                /** @enum {string} */
                action: "install" | "upgrade";
                /** @description The catalog entry or program; empty for a file outside the catalog. */
                id?: string;
                name: string;
                /** Format: int64 */
                size: number;
                files?: {
                    name: string;
                    sha256?: string;
                    /** Format: int64 */
                    size?: number;
                    url?: string;
                    convert?: string;
                }[];
                /** @description The licence to accept first (a file outside the catalog: `hf:<owner/repo>` of its model page, or `outside:<host>` for a host whose licence cannot be read). */
                licence?: string;
                /** @description The licence a file outside the catalog is published under, as its model page says; shown even when nothing has to be accepted (Apache, MIT…). */
                licence_name?: string;
                licence_url?: string;
                /** @description What the file is for in the workflow that named it (lora, vae, text_encoder, diffusion_model…). */
                role?: string;
                /** @description The account (huggingface, civitai) whose key it needs; a model Hugging Face gates needs the key of an account that agreed to its terms. */
                token?: string;
                /** @description The files of the recipe it gives. */
                for?: string[];
                /** @description Not in the catalog: it comes from the address the file recorded, on `host`. */
                outside?: boolean;
                host?: string;
                /** @description There is no hash to check it against. */
                unverified?: boolean;
                /** @description The hash the host publishes (Hugging Face) is used. */
                hash_from_host?: boolean;
                /** @description The catalog's file is not byte for byte the one the item was made with. */
                differs?: boolean;
            }[];
            present?: string[];
            licences?: {
                id: string;
                items: string[];
                /** @description What the person reads before accepting. Every licence of the plan has it (when nothing else is known `name` is the id), so the client needs no catalog entry to show it. */
                terms: {
                    id?: string;
                    name: string;
                    /** @description Where the text is. */
                    url?: string;
                    /** @description Its conditions in a line. */
                    summary?: string;
                    /** @enum {string} */
                    commercial: "yes" | "conditions" | "no" | "unknown";
                    /** @description The version of the text that is accepted (recorded with the acceptance). */
                    version?: string;
                    territory?: string;
                    policy?: string;
                    policy_url?: string;
                    /** @description How to ask the licensor for a licence outside its territory. */
                    request?: string;
                };
            }[];
            tokens?: string[];
            unresolved?: {
                file: string;
                role?: string;
                sha256?: string;
                reason: string;
                /** @enum {string} */
                action: "drop" | "none";
            }[];
            notes?: string[];
            /** Format: int64 */
            disk_bytes: number;
            /** Format: int64 */
            free_bytes?: number;
            fits: boolean;
            /** @description How the result runs on this machine: yes, tight or no (empty when unknown). */
            verdict?: string;
        };
        UsageTotals: {
            calls: number;
            /** @description Includes the cached ones. */
            tokens_in: number;
            tokens_cached: number;
            tokens_out: number;
            duration_ms: number;
            /** @description Calls whose result was not `ok`. */
            errors: number;
            /** @description Null when no call of the group has a cost (a remote model without a price). */
            cost_usd: number | null;
            /** @description Calls whose tokens are characters / 4 because the provider reported none. */
            estimated_calls: number;
            remote_calls: number;
            local_calls: number;
        };
        UsageCompression: {
            count: number;
            chars_in: number;
            chars_out: number;
            /** @description Of the compressions that shrank the text. */
            tokens_in: number;
            tokens_out: number;
            tokens_saved: number;
            saved_pct: number;
            /** @description Tokens saved at the input price of the model the text went to; 0 for a local model, null when there is no price. */
            saved_usd: number | null;
            duration_ms: number;
        };
        UsageCompressionGroup: components["schemas"]["UsageCompression"] & {
            key: string;
        };
        UsagePrice: {
            provider?: string;
            model: string;
            input: number;
            cached_input?: number;
            output: number;
            as_of?: string;
            source?: string;
            /** @description The last day (YYYY-MM-DD) of an introductory price; the day after, `then` is the price. */
            until?: string;
            /** @description The price from the day after `until`. */
            then?: {
                input?: number;
                cached_input?: number;
                output?: number;
            };
            /** @description A price the person set. */
            custom?: boolean;
        };
        UsagePrices: {
            as_of: string;
            note?: string;
            defaults: components["schemas"]["UsagePrice"][];
            overrides: components["schemas"]["UsagePrice"][];
            effective: components["schemas"]["UsagePrice"][];
        };
        AssistPlacement: {
            model: string;
            /**
             * @description What was asked (`assistant_device`).
             * @enum {string}
             */
            device: "cpu" | "gpu" | "auto";
            /**
             * @description Where the last call went.
             * @enum {string}
             */
            chosen?: "cpu" | "gpu";
            /**
             * @description Where Ollama put the model on the last call.
             * @enum {string}
             */
            placed?: "GPU" | "GPU and CPU" | "CPU";
            /** @description How the device was chosen. */
            why?: string;
            /** @description Set when the model runs where it was not meant to: the GPUs were chosen and it is on the CPU (about 20 times slower) or split. */
            notice?: string;
            /** @description True when `notice` is set: `POST /api/assist/placement/reload` puts it right. */
            reload?: boolean;
            /** @description The speed of the last call (absent when Ollama did not say). */
            tokens_per_second?: number;
            /** @description The models Ollama holds in memory. */
            loaded?: components["schemas"]["AssistLoadedModel"][];
            /** @description The models of other programs that hold video memory and that Ollama keeps loaded for ever. They are unloaded only when the person names them in the reload. */
            pinned?: components["schemas"]["AssistLoadedModel"][];
        };
        AssistLoadedModel: {
            name: string;
            /** Format: int64 */
            size_bytes: number;
            /** Format: int64 */
            vram_bytes: number;
            /** @enum {string} */
            where: "GPU" | "GPU and CPU" | "CPU";
            /** @description It is the assistant's model. */
            ours: boolean;
            /** @description Not ours and kept for more than an hour (`keep_alive -1`). */
            pinned: boolean;
        };
        DataStatus: {
            /** @enum {string} */
            engine: "sqlite" | "mysql" | "postgres";
            migrations: {
                applied: components["schemas"]["DataMigration"][];
                /** @description The migrations this program has and the database has not applied. */
                pending: string[];
            };
            tables: components["schemas"]["DataTableRows"][];
            imports: components["schemas"]["DataImportRecord"][];
            legacy_files: components["schemas"]["DataLegacyFiles"][];
        };
        DataMigration: {
            /** @example 202611181200_history */
            id: string;
            /** Format: date-time */
            applied_at: string;
        };
        DataTableRows: {
            name: string;
            /** Format: int64 */
            rows: number;
        };
        DataImportRecord: {
            /** @example music-motion/parts */
            entity: string;
            /** @enum {string} */
            state: "done" | "failed";
            /** @description Rows created from files. */
            created: number;
            /** @description Rows that were already there and were left as they are. */
            existing: number;
            skipped: {
                path: string;
                reason: string;
            }[];
            /** @description Why a failed import failed; the transaction was undone. */
            error?: string;
            /** Format: date-time */
            started_at: string;
            /** Format: date-time */
            finished_at?: string;
        };
        DataLegacyFiles: {
            entity: string;
            files: number;
            /** Format: int64 */
            bytes: number;
        };
        DataImportRequest: {
            /** @description The entity to import again. Without it, every entity that has not been imported. */
            entity?: string;
        };
        DataImportAnswer: {
            imports: components["schemas"]["DataImportRecord"][];
        };
        DataCleanRequest: {
            entities: string[];
        };
        DataCleanAnswer: {
            cleaned: {
                entity: string;
                deleted: number;
                /** Format: int64 */
                bytes: number;
            }[];
        };
        PromptPreset: {
            /** @description Given by the server. */
            id?: string;
            /** @enum {string} */
            kind: "image" | "video" | "motion" | "music" | "animation" | "model3d";
            title?: string;
            prompt: string;
            negative?: string;
            /** @description Lower case, at most 20. */
            tags?: string[];
            engine?: string;
            language?: string;
            /** @description Where it comes from; required in a bundle (`user` for the person's own). */
            source?: string;
            /** @description Its id at the source; with `kind` and `source` it says a preset was already imported. */
            source_id?: string;
            /** @description Required in a bundle. */
            licence?: string;
            nsfw?: boolean;
            /** @description The person's own; only these can be deleted. */
            own?: boolean;
            /** Format: date-time */
            created_at?: string;
        };
        /** @description All fields are optional. An empty body, or an empty `address`, removes the tool (and its key). Without `user`, no user is saved. With `secret` absent the saved key is kept if the address and the user do not change; with `secret` (even if empty) what arrives is saved. */
        MonitoringRequest: {
            address?: string;
            user?: string;
            /** @description Omit to keep the saved one. */
            secret?: string;
        };
        MonitoringTools: {
            tools: {
                /** @enum {string} */
                id: "grafana" | "prometheus" | "loki" | "redis";
                address?: string;
                user?: string;
                secret_set: boolean;
                /**
                 * @description Where the tool comes from: saved here, the `MONITORING_<TOOL>_ADDRESS|USER|SECRET` variables (the default while nothing is saved for it) or none.
                 * @enum {string}
                 */
                source: "setting" | "env" | "default";
            }[];
        };
        DatabaseRequest: {
            /** @enum {string} */
            driver: "sqlite" | "mysql" | "postgres";
            host?: string;
            port?: number;
            name?: string;
            user?: string;
            /** @description Omit to keep the saved one. */
            password?: string;
            /** @description Name of this server in the history (empty: the machine's own). PUT only. */
            server_name?: string;
        };
        DatabaseView: {
            driver: string;
            host?: string;
            port?: number;
            name?: string;
            user?: string;
            password_set: boolean;
        };
        DatabaseSettings: {
            saved: components["schemas"]["DatabaseView"];
            active: components["schemas"]["DatabaseView"];
            restart_required: boolean;
            /**
             * @description Where `saved` comes from: the settings file, the `VERITMO_DB_*` variables of the environment (the default while nothing is saved) or the SQLite file.
             * @enum {string}
             */
            source: "setting" | "env" | "default";
            server_name: string;
            servers: string[];
        };
        SoundTag: {
            tag: string;
            /** @description Cosine similarity with the sound (not a probability). */
            score: number;
        };
        LibraryPlaylist: {
            /**
             * @description Lowercase letters, digits and hyphens.
             * @example for-running
             */
            id: string;
            name: string;
            /** @description Song keys (`project/track/seed`) in order. */
            songs: string[];
        };
        /** @description A song of the library, as `GET /api/library` lists it, with its stars. */
        LibrarySong: {
            /** @example songs/ballad/7 */
            key: string;
            project: string;
            track_id: string;
            variant: number;
            seed: number;
            title: string;
            caption?: string;
            lyrics?: string;
            instrumental?: boolean;
            bpm?: number;
            keyscale?: string;
            vocal_language?: string;
            audio_seconds?: number;
            /** @description The length of the audio as the song map reads it, to the millisecond. Absent when it cannot be measured. */
            duration?: number;
            file: string;
            cover?: string;
            favorite?: boolean;
            /**
             * @description What made the song; empty for a song the person brought (`origin: own`): no engine or model is attributed to it.
             * @enum {string}
             */
            generator: "ace-step" | "heartmula" | "diffrhythm2" | "";
            /**
             * @description `own` for a song the person brought (added with `POST /api/projects/{id}/songs/own`) and that a run copied as it came; absent for a generated one.
             * @enum {string}
             */
            origin?: "own";
            generated_at?: string;
            client: string;
            /** @description Its stars; absent when it has none. */
            rating?: number;
        };
        /** @description How a finding is fixed. `trim` requires `seconds`, `reseed` requires `seed`, `motion_prompt` requires `motion_prompt` and `prompt` requires `prompt`. */
        Fix: {
            /** @enum {string} */
            kind: "trim" | "reseed" | "motion_prompt" | "prompt";
            params?: {
                [key: string]: unknown;
            };
        };
        Review: {
            id: string;
            project: string;
            /** @enum {string} */
            state: "analyzing" | "ready" | "failed";
            /** @description Vision model used; empty if it was only measured. */
            model?: string;
            /** @description Clips being analysed. */
            total: number;
            /** @description Clips already analysed. */
            done: number;
            notes?: string;
            error?: string;
            /** Format: date-time */
            created_at: string;
            /** Format: date-time */
            finished_at?: string;
        };
        ReviewSummary: components["schemas"]["Review"] & {
            findings?: number;
            pending?: number;
        };
        Finding: {
            id: string;
            review_id: string;
            scene: string;
            /** @description deformation, color_drift, blur or observation (the user's own). */
            kind: string;
            /** @enum {string} */
            source: "auto" | "manual";
            from_seconds: number;
            severity: number;
            description: string;
            has_frame: boolean;
            fix: components["schemas"]["Fix"];
            /** @enum {string} */
            status: "pending" | "running" | "done" | "failed" | "skipped";
            run_id?: string;
            message?: string;
            /** Format: date-time */
            created_at: string;
        };
        Provider: {
            id: string;
            name: string;
            /** @enum {string} */
            type: "ollama" | "openai";
            base_url: string;
            text_model: string;
            vision_model: string;
            builtin: boolean;
            remote: boolean;
            /** @description Whether a key is saved; the key is never returned. */
            key_set: boolean;
            /** @description `true` when this edition does not use the provider's address (another edition saved it): no task runs on it. */
            blocked?: boolean;
            /** @description The preset it was created from (`GET /api/providers/presets`); absent when the address was edited by hand. */
            preset?: string;
            /** @description Whether its model list is asked for when testing it (`false` for a preset that does not serve it). */
            lists_models: boolean;
            /**
             * Format: date-time
             * @description When it was last tested; absent when never tested or when its key or address changed since.
             */
            tested_at?: string;
            /** @description Whether that test succeeded (a chat answered). */
            test_ok?: boolean;
        };
        ProviderPreset: {
            /** @enum {string} */
            id: "anthropic" | "gemini" | "openrouter" | "openai";
            name: string;
            base_url: string;
            lists_models: boolean;
            /** @description Suggested names, the first is the default; the person edits them. */
            text_models: string[];
            vision_models: string[];
            /** @description Where the key comes from. */
            key_hint: string;
            /** @description The caveats of the provider's compatibility layer. */
            notes: string;
        };
        ProviderInput: {
            /**
             * @description On create only: fills `type`, `base_url`, `name`, `text_model` and `vision_model` from the preset when absent; anything given wins. Unknown: `400` naming the known ids. Without a preset, `name`, `type` and `base_url` are required.
             * @enum {string}
             */
            preset?: "anthropic" | "gemini" | "openrouter" | "openai";
            /** @description On create only; lowercase letters, digits and hyphens, up to 40. Without it, it is derived from the name. */
            id?: string;
            name?: string;
            /** @enum {string} */
            type?: "ollama" | "openai";
            base_url?: string;
            text_model?: string;
            vision_model?: string;
            /** @description API key (up to 500 characters, no spaces). Absent: unchanged; empty: remove it. */
            key?: string;
        };
        Routing: {
            /** @description Present only when a saved provider created from a preset has been tested with success: for `motion_graphics` and `quality` (the frame review), the external provider that fits them. Nothing is routed by it; `PUT /api/routing` does that, with the consent rules of remote providers. */
            suggested?: {
                [key: string]: {
                    provider_id: string;
                    name: string;
                    reason: string;
                };
            };
            routing: {
                [key: string]: {
                    provider: string;
                    name: string;
                    remote: boolean;
                    consented: boolean;
                    model: string;
                };
            };
            max_calls: number;
        };
        Installation: {
            installed: boolean;
            dir?: string;
            /** @enum {string} */
            mode?: "native" | "docker";
            version?: string;
            groups: components["schemas"]["InstalledGroup"][];
            total_bytes: number;
            /** @description The icons the setup made (the app, the shortcut). */
            launchers: string[];
            server: {
                pid: number;
            };
        };
        InstalledGroup: {
            /** @enum {string} */
            id: "programs" | "models" | "data";
            size_bytes: number;
            items: components["schemas"]["InstalledItem"][];
        };
        InstalledItem: {
            /** @description The item of the install record (programs and models); the key to give in `keys`. */
            key?: string;
            name?: string;
            /** @enum {string} */
            kind?: "archive" | "file" | "nuget" | "model";
            /** @description Only in `data`: what the person owns, relative to the folder. */
            path?: string;
            size_bytes: number;
            files?: number;
            /** @description The features of the setup that need it. */
            features?: string[];
        };
        UninstallRequest: {
            /** @enum {string} */
            mode: "all" | "keep-programs" | "custom";
            /** @description Only with `custom`. */
            keys?: string[];
            /** @description Also delete the person's data; only with `all`, and the removal then needs `confirm_text`. */
            with_data?: boolean;
            /** @description The removal only: the `plan_id` of the plan the person confirmed. */
            plan_id?: string;
            /** @description The removal with `with_data` only: `delete my data` or `borrar mis datos`. */
            confirm_text?: string;
        };
        UninstallPlan: {
            plan_id: string;
            mode: string;
            items: string[];
            files: number;
            freed_bytes: number;
            /** @description Files of the items that stay, and why. */
            kept: {
                path: string;
                why: string;
            }[];
            /** @description What the person owns in the folder; it stays unless `data_deleted`. */
            data: {
                path: string;
                size: number;
            }[];
            data_deleted: boolean;
            everything: boolean;
            icons: string[];
            /** @description The removal needs this server to stop: it is answered `202`. */
            stops_server: boolean;
        };
        UninstallDone: {
            /** @enum {string} */
            state: "done";
            removed_files: number;
            freed_bytes: number;
            kept: {
                path: string;
                why: string;
            }[];
        };
        UninstallScheduled: {
            /** @enum {string} */
            state: "scheduled";
            /** @description Where the helper writes what it did (`last-uninstall.json`). */
            result_file: string;
        };
        /** @description The server settings in use. All the blocks always arrive. */
        SettingsResponse: {
            /** @description How much of its recipe every PNG and MP4 this server makes carries (a project's own `metadata` wins). */
            metadata: {
                /**
                 * @description `full`: the `parameters` text, the dataset entry and the recipe; `dataset`: `parameters` and the entry; `basic`: `parameters` only; `none`: nothing. No level writes a directory, a user, a host, a token or the text of a private source.
                 * @enum {string}
                 */
                level: "full" | "dataset" | "basic" | "none";
                /**
                 * @description `setting` when `PUT /api/settings {metadata}` saved it, `default` (`full`) otherwise.
                 * @enum {string}
                 */
                source: "setting" | "default";
            };
            /** @description The hosts the person added, besides huggingface.co, civitai.com and github.com, that the models of an opened file may be downloaded from (see `POST /api/import/file`). */
            import_hosts?: string[];
            ollama: components["schemas"]["OllamaSetting"];
            heartmula: components["schemas"]["MusicServiceSetting"];
            diffrhythm2: components["schemas"]["MusicServiceSetting"];
            /** @description How the 3D generator (both engines) runs on this machine. */
            model3d: {
                /**
                 * @description `dotnet` (the `triposr` and `stable-fast-3d` services of `bin/services`) or `docker` (the container of `docker/model3d`).
                 * @enum {string}
                 */
                backend: "dotnet" | "docker";
                /**
                 * @description `setting` when `PUT /api/settings {model3d_backend}` saved it, `default` otherwise (the .NET service).
                 * @enum {string}
                 */
                backend_source: "setting" | "default";
            };
            /** @description Remote model provider. */
            remote: {
                /** @description Cap on calls to a remote provider. */
                max_calls: number;
            };
            browser: components["schemas"]["BrowserSetting"];
            motion_model: components["schemas"]["MotionModelSetting"];
            /** @description The settings of the music-motion pieces. */
            music_motion: {
                /** @description When true every part draft is graded by the vision model of the `check` task after its previews are drawn (a request's own `review` wins). Off by default. Saved with `PUT /api/settings {music_motion: {review_drafts}}`. */
                review_drafts: boolean;
            };
        };
        OllamaSetting: {
            /** @description The address in use. */
            host: string;
            /** @enum {string} */
            source: "setting" | "env" | "default";
            /** @description `true` when the address is not this machine. */
            remote: boolean;
            /** @description The saved value, or empty. */
            saved: string;
        };
        /** @description Optional external music service (HeartMuLa or DiffRhythm2). The token is never returned: it only says whether there is one. */
        MusicServiceSetting: {
            /** @description The address in use (the saved one, else the one of the environment), or empty. */
            saved: string;
            /** @description A token is set: the saved one, or the environment's when the address is the environment's. */
            token_set: boolean;
            /** @description `true` when the address is not this machine: the lyrics and tags leave this computer. */
            remote: boolean;
            /** @description The person agreed to send them to that address (always `true` if it is this machine, and when the address is the one the environment gives). */
            consented: boolean;
            /**
             * @description Where the address comes from: saved here, the `HEARTMULA_HOST` / `DIFFRHYTHM2_HOST` variable (the default while nothing is saved) or none.
             * @enum {string}
             */
            source: "setting" | "env" | "default";
            /**
             * @description How the generator runs on THIS machine: `dotnet` (the .NET service, the default) or `docker` (its Python container, started and stopped by `/api/music/engines/{engine}/start` and `/stop` like the service). An address in `saved` wins over it: the generator is then an external service and `/start` and `/stop` answer `409`.
             * @enum {string}
             */
            backend: "dotnet" | "docker";
            /**
             * @description Where `backend` comes from: saved here, or the default (`dotnet`). There is no environment variable for it.
             * @enum {string}
             */
            backend_source: "setting" | "default";
        };
        /** @description The browser that draws the motion graphics. */
        BrowserSetting: {
            /** @description The saved path, or empty (it is looked up in the PATH). */
            saved: string;
            /** @description There is a browser that can be used now. */
            found: boolean;
            path?: string;
            version?: string;
            /** @description Why none can be used, and how to fix it. */
            error?: string;
        };
        /** @description The model that writes the pages of the motion graphics. */
        MotionModelSetting: {
            /** @description The saved model, or empty. */
            saved: string;
            /** @description The one used if none is saved. */
            default: string;
        };
        Error: {
            error: {
                /** @enum {string} */
                code: "invalid_request" | "validation_failed" | "not_found" | "conflict" | "forbidden" | "internal_error" | "method_not_allowed" | "unauthorized" | "engine_not_running" | "content_not_allowed" | "describe_refused" | "describe_minor" | "unavailable" | "assist_refused" | "consent_required" | "no_model" | "model_not_allowed" | "too_many_calls" | "queue_full" | "too_many_attempts" | "host_not_allowed";
                message: string;
                reason?: string;
                /** @description Who refused the request (with `describe_refused`). */
                provider?: string;
                /** @description What it can be retried with (with `describe_refused`): other vision models of the same provider and other providers that have one. */
                alternatives?: {
                    provider: string;
                    name: string;
                    model: string;
                }[];
            };
        };
        /** @description What is asked for. All fields are optional except that a `prompt` or a start image is needed. Without `option` the default is used; without `duration`, 5 s; without `aspect_ratio`, 16:9; without `quality`, `high`. */
        GenerationRequest: {
            /** @description The text (up to 2000 characters). With a start image it describes the motion. */
            prompt?: string;
            /** @description Identifier from `GET /api/generation/options`. */
            option?: string;
            /** @description Seconds of the scene (each option gives the range). */
            duration?: number;
            /** @enum {string} */
            aspect_ratio?: "16:9" | "9:16" | "1:1" | "4:3" | "3:4";
            /**
             * @description Scales the sides of the image and the clip: half, three quarters, full.
             * @enum {string}
             */
            quality?: "draft" | "normal" | "high";
            /** @description Have the model write the sound (MiniMax H3 and LTX 2.3 only). */
            audio?: boolean;
            /** @description The label the client puts on the generation (like `adult` in a scenes.yaml). With `true` a server that hides adult content rejects it. */
            adult?: boolean;
            /** @description The identifier of another generation of the API whose input files (start image, end image, references, or the 3D scene of the option `blender`) are used without sending them again. `422` if input parts are also sent, if it does not exist or if it kept none; a `blender.description` sent with it takes the place of the reused scene. */
            reuse_inputs_of?: string;
            /** @description The 3D scene of the option `blender`: `description` is the JSON of a scene, checked like a hand-written one for the request's `duration` (`422` naming each fault by its place). Only that option takes it. A generation reports `blender: {}`: the description is one of its `inputs` (`kind: scene`). */
            blender?: {
                description?: {
                    [key: string]: unknown;
                };
            };
            /** @description The name of the dashboard making the request, its own (for example `video-studio`): 1 to 32 lowercase letters, digits or hyphens. Without it, `unknown` applies; if it does not match the pattern, `422` and nothing is created. It is saved in the project's `scenes.yaml` and in the run, and is used to group in the statistics and the metrics. */
            client?: string;
        };
        Generation: {
            id: string;
            /** @description The dashboard that requested it (`unknown` if it named none or if it predates this field). */
            client: string;
            /** @enum {string} */
            state: "queued" | "running" | "done" | "failed";
            /** @description 0 to 100. */
            progress: number;
            request: components["schemas"]["GenerationRequest"];
            run_id: string;
            /** @description How long the clip the engine makes lasts; a longer duration repeats it. */
            clip_seconds: number;
            /** @description Seconds it takes on this machine. */
            estimate?: number;
            /** Format: date-time */
            created_at: string;
            /**
             * Format: int64
             * @description What its files take up on disk (counted here and not in the per-project storage).
             */
            size_bytes: number;
            /** @description The video's address, when done. */
            video?: string;
            /** @description Why it failed. */
            error?: string;
            /** @description The files it used, in the order they were sent: the start image first and then the others. A generation that predates the inputs gives only its start image; with none, the list is empty. */
            inputs: components["schemas"]["GenerationInput"][];
        };
        GenerationInput: {
            /** @enum {string} */
            kind: "start_image" | "end_image" | "reference_image" | "reference_video" | "reference_audio" | "scene";
            /** @description Its name in the generation project's `sources/`. */
            name: string;
            /** @description Read-only address it is downloaded from (a project artifact, with the same access as the video). */
            address: string;
        };
        MusicMotionCatalog: {
            parts: components["schemas"]["MusicPart"][];
            characters: components["schemas"]["MusicCharacter"][];
            backgrounds: components["schemas"]["MusicBackground"][];
            /** @description `simple`, `medium`, `advanced`. */
            levels: string[];
            /** @description `typographic`, `illustrated`. */
            styles: string[];
            frame_rates: number[];
            /** @description A character's actions, in time with the beat. */
            actions: string[];
            /** @description The typefaces a design can use. */
            fonts: string[];
            /** @description The CSS font stack of each name in `fonts`, as the page of a piece sets it. */
            font_stacks: {
                [key: string]: string;
            };
            /** @description Which names in `fonts` are embedded in the pages as `data:` fonts: the six of the free pack (`inter`, `space-grotesk`, `jetbrains-mono`, `playfair-display`, `bebas-neue`, `fraunces`) and the old names that map to it (`grotesk` to Inter, `mono` to JetBrains Mono, `serif` to Fraunces, `heavy` to Bebas Neue; their old system stack stays as the fallback). `rounded` and `condensed` stay system stacks and are not here. */
            font_files: {
                [key: string]: {
                    family?: string;
                    weights?: number[];
                    /** @description `OFL-1.1` for the whole pack. */
                    licence?: string;
                };
            };
            /** @description `dark`, `light`. */
            modes: string[];
            /** @description What this server's scripts support beyond the base format: `animate` (keyframes on a parameter, see `MusicScriptPiece.animate`) and `layers` (lanes of parts over the pieces, see `MusicScript.layers`). A dashboard checks it before it saves a script that needs it. `svg` is not about scripts: it says `POST /api/assist/svg` exists. `review` says part drafts and pieces can be graded by the vision model (`review` on `POST /part-drafts` and `/scenes`, `POST /pieces/{id}/review`, the setting `music_motion.review_drafts`). `theme` says a design may carry `theme` and `transition_seconds`, the pack of fonts is embedded and the built-in `hud-chrome` and `grain` parts exist. `blender-motion` says a piece of a script can be a 3D scene (`MusicScriptPiece.blender`) with `POST /pieces/{id}/script/{piece}/blender`; `blender-models` says such a piece can place the 3D models (`.glb`) of its piece (`PUT|GET|DELETE /pieces/{id}/models`); `blender` is a different entry: it says the datasets can have 3D scenes. `video-background` says a piece of a script can play a video behind it (`MusicScriptPiece.background`, `PUT|POST|GET|DELETE /pieces/{id}/backgrounds`, `GET /pieces/{id}/backgrounds/{name}/file`) and each part of the catalog says `over_video`. `video-track` says the script has a free video track (`MusicScript.video`, `GET /pieces/{id}/backgrounds/{name}/frame` and `/thumbs`, `POST /pieces/{id}/video/split` and `/join`, `verse_layout` in a design) and that `background` is a shorthand for an item of it. `verse-legibility` says the parts of the catalog list `bands` and that `GET /pieces/{id}` and `PUT /pieces/{id}/script` answer `verse_notes`. `scene` says scenes written for the verses of a piece exist: `scene` on `POST /part-drafts`, `verse: own`/`hit: own` in a part's manifest, `POST /pieces/{id}/scenes` and `include=scene`/`piece=` on the catalog. `lipsync` says the lip-sync step exists (`lipsync` on `POST .../chop/project`, `lipsync` on a scene): it is experimental and its result is poor, see `experimental`. */
            features: string[];
            /** @description The features of this server that are offered knowing that their result is poor, and off unless asked for. Today only `lipsync`: its warning is the one sentence a client shows next to the control that turns it on (the same words as the `warnings` of `chop/project`), and `available` says whether the service can do it now (a dashboard disables the control, with `reason`, when it cannot). Only the server's own words are shown: the warning is not to be rewritten. */
            experimental: {
                /** @description `lipsync`. */
                feature: string;
                /** @description Lip sync is experimental and the result is poor (the mouth is redrawn at low resolution and can look soft or pasted on). Leave it off unless you want to try it. */
                warning: string;
                available: boolean;
                /** @description Why it cannot be used now: the service is not installed or stopped (start it from Environment), a model file is missing (the command that makes it is named), or no card has the memory. Absent when it can. */
                reason?: string;
            }[];
        };
        /** @description The last batch of scenes written for the script of a piece (`POST /pieces/{id}/scenes`). */
        MusicSceneBatch: {
            /** @enum {string} */
            state: "writing" | "done" | "cancelled" | "failed";
            /** @description Drafts finished (ready or failed) so far. */
            done: number;
            total: number;
            drafts: {
                script_piece: string;
                /** @description The part draft (`GET /part-drafts/{id}`, with its preview); empty while pending. */
                draft_id?: string;
                /**
                 * @description The draft's own state; `approved` when the draft is gone because it became a part.
                 * @enum {string}
                 */
                state: "pending" | "writing" | "ready" | "failed" | "approved";
                error?: string;
                /** @description True when no answer passed the checks: the script piece keeps the scene it had; `problems` are the last ones the checks found. */
                kept_previous?: boolean;
                /** @description What the program repaired in the draft's last answer before the checks. */
                repairs?: components["schemas"]["MusicDraftRepair"][];
                problems?: string[];
            }[];
            /** @description Script pieces that kept their scene in an earlier batch and were not part of this one (same fields as `drafts`), so the piece still knows which scenes are older than the batches. A piece review names them first. */
            earlier?: {
                script_piece?: string;
                draft_id?: string;
                state?: string;
                error?: string;
                kept_previous?: boolean;
                problems?: string[];
                repairs?: components["schemas"]["MusicDraftRepair"][];
            }[];
            model?: string;
            provider?: string;
            /** @enum {string} */
            brief_mode: "metaphor" | "literal";
            /** @description What every draft of the batch was asked to be reviewed with. */
            review?: {
                min?: number;
                attempts?: number;
            };
            /** Format: date-time */
            started_at: string;
            /** Format: date-time */
            finished_at?: string;
            error?: string;
        };
        /** @description The last review of a whole piece (`POST /pieces/{id}/review`). */
        MusicPieceReview: {
            /** @enum {string} */
            state: "running" | "done" | "failed";
            /** Format: date-time */
            started_at: string;
            /** Format: date-time */
            finished_at?: string;
            model?: string;
            /** @description The script pieces the review left out because Blender draws them (a 3D scene is not a page to grade). `422` when every piece is one. */
            skipped?: string[];
            scenes: {
                script_piece: string;
                score: number;
                /** @enum {string} */
                verdict?: "pass" | "weak" | "fail";
                notes: string[];
                error?: string;
            }[];
            /** @description The piece as a whole, from a contact sheet of one frame per scene: whether type, palette and frame are consistent and whether scenes repeat a metaphor. */
            overall?: {
                score?: number;
                notes?: string[];
                /** @description Groups of script pieces that use the same metaphor. */
                repeated?: string[][];
                /**
                 * @description With every word covered, do the frames still tell a story a stranger can follow? Absent when the reviewer did not answer.
                 * @enum {string}
                 */
                pictures_alone?: "yes" | "no";
                /**
                 * @description Does each frame cause the next? Absent when the reviewer did not answer.
                 * @enum {string}
                 */
                causes_next?: "yes" | "no";
                error?: string;
            };
            error?: string;
        };
        MusicPiecePreview: {
            width: number;
            height: number;
            fps: number;
            scenes: {
                id: string;
                start: number;
                end: number;
                /** @description The page of the piece, wrapped for a sandboxed frame. Empty for a 3D piece. */
                html: string;
                /** @description The song map cut to the piece, as the renderer gives it to the page. `{}` for a 3D piece. */
                song: Record<string, never>;
                /** @description The piece is a 3D scene drawn by Blender: it has no page. Ask for its frames with `GET /pieces/{id}/frame?t=` or `POST /pieces/{id}/script/{piece}/blender/frame`. */
                blender?: boolean;
                /** @description An item of the video track is over the piece: its page is on a transparent background to be laid over the video. */
                layer?: boolean;
            }[];
            /** @description The video track of the script, in order, so a dashboard can play each clip under the transparent pages with a `<video>` of its own. Absent for a script with no track. */
            video?: {
                id: string;
                clip: string;
                /** @description Where to play the clip (`GET /pieces/{id}/backgrounds/{name}/file`). */
                url: string;
                media_type?: string;
                /** @description How long the file lasts (0 when it cannot be read). */
                file_seconds?: number;
                start: number;
                end: number;
                /** @description How long the item is built: its own length and the crossfade into the next item. */
                build_seconds: number;
                /** @description The strips of the design's background colour the render lays over this item, over the global `scrim`, on the band where the verse of a piece that touches it is drawn (worked out from the brightness of the clip behind the verse; absent for none, and never saved in the script). Each one is a trapezoid across the full width: `scrim` of the colour (0 to 0.8) over the rows of the verse (`top` 6 % to 22 % of the height, `center` 42 % to 58 %, `bottom` 78 % to 94 %), fading linearly to nothing over 6 % of the height above and below. `GET .../frame` draws them; a dashboard that draws the band over a `<video>` with this profile shows the same picture. */
                local_scrims?: {
                    /** @enum {string} */
                    band: "top" | "center" | "bottom";
                    scrim: number;
                }[];
                scrim: number;
                /** @description The crossfade into this item that applies (0 for a cut or a gap). */
                transition_seconds?: number;
                /** @description Second of the file where the part starts. */
                from?: number;
                /** @description Second of the file where the part ends. */
                to?: number;
                speed?: number;
                /** @description The part is shorter than the item and repeats from its start. */
                repeats?: boolean;
            }[];
            replacements: {
                piece: string;
                from: string;
                to: string;
            }[];
            /** @description What the proposal did not use of what it was given: a reference with no rhythm sheet (analysed before shots existed: run its breakdown) or one that is no longer in the library. */
            notes?: string[];
        };
        ModelPack: {
            id: string;
            name: string;
            author: string;
            /** @description `CC0` for every pack of the list; for a pack the person imported, the text they gave. */
            licence: string;
            /** @description Whether the licence asks for the author to be named. */
            attribution: boolean;
            /**
             * @description `generated` is the pack of the models that an engine made (`GET /api/models3d/engines`): created with the first one, removable like any pack, and an import over its id is `409`.
             * @enum {string}
             */
            source: "catalog" | "user" | "generated";
            page?: string;
            version?: string;
            size_bytes: number;
            description?: string;
            tags: string[];
            /** @enum {string} */
            state: "available" | "installing" | "installed" | "failed";
            /** @description Why a pack is `failed`. */
            error?: string;
            /** @description Only while the pack is `installing`: `done` is the bytes of the zip downloaded and `total` its size in bytes (the size the host announces, or the one in the list); it is not a count of files. */
            progress?: {
                done?: number;
                total?: number;
            };
            /** @description How many models it has when installed. */
            models: number;
            /** @description Files of the pack that were left out of the catalog and why. */
            skipped?: {
                file?: string;
                reason?: string;
            }[];
        };
        LibraryModel: {
            /** @description `<pack>/<name>`, what `from` takes. */
            id: string;
            pack: string;
            name: string;
            tags: string[];
            /** @description The animations the file has (possibly none). */
            clips: string[];
            triangles: number;
            /** @description The pictures the file refers to; the copy of a model brings them. */
            needs: string[];
            /** @description For a generated model, its engine's. */
            licence: string;
            author: string;
            attribution: boolean;
            /** @description Only for a generated model: the text it was made from (or the name of the picture). */
            prompt?: string;
            /** @description Only for a generated model: `triposr` or `sf3d`. */
            engine?: string;
            /** @description Only for a generated model: the engine's version (`triposr@<commit>`, or `triposr-net@<version>` / `sf3d-net@<version>` from the .NET services). */
            engine_version?: string;
            /**
             * Format: date-time
             * @description Only for a generated model.
             */
            generated_at?: string;
            /**
             * @description Where it comes from.
             * @enum {string}
             */
            source?: "catalog" | "user" | "generated";
            /** @description Only for a generated model made by a project or a generation: which one. */
            project?: string;
            /** @description Only with `project`: the name the entry gave the model (`-<n>` after the first variant). */
            entry?: string;
            /** @description Only for a generated model that was asked for as adult content. */
            adult?: boolean;
        };
        /** @description A prompt or a picture (the picture goes in a multipart request, as the `image` part), never both. */
        ModelGenerationRequest: {
            prompt?: string;
            /**
             * @default triposr
             * @enum {string}
             */
            engine: "triposr" | "sf3d";
            /**
             * @default normal
             * @enum {string}
             */
            detail: "low" | "normal" | "high";
            /** @description A plain lower-case name (letters, digits, `.`, `_`, `-`); made from the prompt when it is absent. */
            name?: string;
            /** @description The dashboard that asks (see `client` in the generation API). */
            client?: string;
            /** @description Marks the model as for people of 18 or older; `422` on a server that does not keep that content. */
            adult?: boolean;
        };
        ModelGeneration: {
            /** @description `api-m3d-…` */
            id: string;
            /** @description The dashboard that requested it (`unknown` if it named none). */
            client: string;
            /** @enum {string} */
            state: "queued" | "running" | "done" | "failed" | "cancelled";
            /**
             * @description Only while it runs.
             * @enum {string}
             */
            step?: "picture" | "model";
            /** @description Absent when the call brought a picture. */
            prompt?: string;
            /** @enum {string} */
            engine: "triposr" | "sf3d";
            /** @enum {string} */
            detail: "low" | "normal" | "high";
            name: string;
            /** @description `<pack>/<name>` of the model in the library, once it is `done`. */
            model?: string;
            error?: string;
            /** Format: date-time */
            created_at: string;
            /** Format: date-time */
            finished_at?: string;
            /** @description The run that makes it (`GET /api/runs/{id}`, `mode=models3d`). */
            run: string;
        };
        Model3DInstallPlan: {
            engine: string;
            /**
             * @description The way the engine runs that the install is for.
             * @enum {string}
             */
            backend: "dotnet" | "docker";
            /** @description What the job would run, in order. */
            parts: ("service" | "image" | "weights")[];
            /** @description Files of the weights folder that are not there. */
            missing: string[];
            /**
             * Format: int64
             * @description About how much they take (0 when it was never measured).
             */
            bytes: number;
            licence: components["schemas"]["LicenceTerms"];
            /** @description The weights come from a repository whose licence the person's own Hugging Face account has to accept. */
            gated: boolean;
            /** @description The weights folder. */
            path: string;
            /** Format: int64 */
            free_bytes: number;
        };
        /** @description A licence as a client shows it, above the button that confirms an install: show `name`, `commercial` and `summary`, and link `url`. The server only describes the licence; it never accepts one for anyone. Where an acceptance is required (`id` is set) the install is refused until the request carries `accept_licence` with that `id`, which a client sends only after the person agreed. */
        LicenceTerms: {
            /** @description Set where an explicit acceptance is required (`stability-community`, `ideogram-non-commercial`, `minimax-h3-community`, `krea2-community`, `flux-dev-non-commercial`, `flux-non-commercial`): the value to send back as `accept_licence`. */
            id?: string;
            /** @description The licence's name. */
            name: string;
            /** @description Where its text is (the model's page for a catalog entry). */
            url?: string;
            /** @description Its conditions in one line. */
            summary?: string;
            /**
             * @description Whether it allows commercial use.
             * @enum {string}
             */
            commercial: "yes" | "conditions" | "no" | "unknown";
            /** @description An acceptance was recorded on this server; present only where one is required. */
            accepted?: boolean;
            /** @description The version of the licence text the person accepts (its date); recorded with the acceptance. Present for a licence that has one (`minimax-h3-community`: `2026-08-02`). */
            version?: string;
            /** @description Where the licence applies, for a licence that limits it (MiniMax H3's excludes the European Union, the United Kingdom, South Korea and the United States). Show it with the licence. */
            territory?: string;
            /** @description The acceptable-use policy that comes with the licence, in a few lines. Show it with the licence: whoever passes the model on has to tell the person. */
            policy?: string;
            /** @description Where the acceptable-use policy is. */
            policy_url?: string;
            /** @description How a person in a place the licence does not cover can ask the licensor for one. */
            request?: string;
        };
        Model3DInstall: {
            id: string;
            engine: string;
            /** @enum {string} */
            backend: "dotnet" | "docker";
            parts: ("service" | "image" | "weights")[];
            /** @description The part that runs now. */
            part?: string;
            /** @enum {string} */
            state: "running" | "done" | "failed" | "cancelled";
            /** @description The part that failed and the last lines of what it printed. */
            error?: string;
            /** @description What the download printed (up to 200 lines), one per step. */
            log: string[];
            /** Format: date-time */
            created_at: string;
            /** Format: date-time */
            finished_at?: string;
        };
        ModelCopy: {
            /** @description The `.glb` in the sources. */
            name: string;
            /** @description The pictures it needs, which are there too (`<pack>--<name>`). */
            pictures: string[];
        };
        MusicLibraryCharacter: {
            name: string;
            width: number;
            height: number;
            anchor: {
                x: number;
                y: number;
            };
            default_pose: string;
            default_expression: string;
            expressions: string[];
            /** @description Pose name to its SVG. */
            poses: {
                [key: string]: string;
            };
            /** @enum {string} */
            source: "builtin" | "user";
        };
        MusicLibraryBackground: {
            name: string;
            svg: string;
            /** @enum {string} */
            source: "builtin" | "user";
        };
        HFBlock: {
            name: string;
            title: string;
            description?: string;
            tags?: string[];
            /** @description As the registry gives it (for example `Apache-2.0 AND MIT`); the licence files travel with the block. */
            license?: string;
            width: number;
            height: number;
            /** @description Seconds. */
            duration: number;
            /** @enum {string} */
            state: "ok" | "needs-files" | "needs-gpu" | "failed" | "unchecked";
            /** @description What the last run of the checks found. */
            problems?: string[];
            edited?: boolean;
            /**
             * @description `component` for a component of the registry (a mountable piece drawn through its demo); absent for a block.
             * @enum {string}
             */
            kind?: "component";
            /** @description A component's family in the registry (`pointers`, `text-effects`, `transitions`...). */
            family?: string;
            profile?: string;
            /**
             * @description What drew it in its last checks.
             * @enum {string}
             */
            runtime?: "upstream" | "builtin";
            origin: components["schemas"]["HFOrigin"];
            /** @description Address of the thumbnail. */
            thumbnail: string;
        };
        HFOrigin: {
            url: string;
            version?: string;
            commit?: string;
            /** @description The registry's own preview picture; an address kept as a reference, never fetched. */
            poster?: string;
            /** @description The registry's own preview video; kept as a reference, never fetched. */
            video?: string;
        };
        HFBlockList: {
            blocks: components["schemas"]["HFBlock"][];
            total: number;
            /** @description How many of the blocks listed are in each state. */
            states: {
                [key: string]: number;
            };
            libs_installed: boolean;
            fix?: string;
        };
        HFBlockDetail: components["schemas"]["HFBlock"] & {
            /** @description The main file of the block. */
            html: string;
            files: string[];
            /** @description The licence files that came with the block (a name with LICENSE, LICENCE or OFL in it), each cut at 64 KB. With `license` and `origin` they are the notice a screen shows next to the block. */
            licenses?: {
                file: string;
                text: string;
            }[];
            /** @description The variables the block declares, as the registry gives them (id, type, label, description, default, min, max, step...). `render` takes values for them by id. */
            variables?: Record<string, never>[];
        };
        HFPutBody: {
            /** @description The new main file. */
            html: string;
        };
        HFPreviewBody: {
            html: string;
            t?: number;
        };
        HFImportBody: {
            /** @description Absolute path, on the server, of the registry/blocks folder of a HyperFrames clone. */
            dir: string;
            /** @description Absolute path of the registry/components folder of the same clone; when given the components are imported too (as `kind: component`). */
            components_dir?: string;
            /** @description Only these blocks. */
            only?: string[];
            force?: boolean;
            /** @description Run the minimum checks on what is imported (default true). */
            check?: boolean;
        };
        HFImportAnswer: {
            imported: {
                name: string;
                written: boolean;
                skipped?: string;
                error?: string;
            }[];
            report?: {
                total?: number;
                by_state?: {
                    [key: string]: number;
                };
                lines?: {
                    name?: string;
                    state?: string;
                    problems?: string[];
                }[];
            };
        };
        HFCheckAnswer: {
            block: components["schemas"]["HFBlock"];
            checks: {
                ok: boolean;
                problems?: string[];
                warnings?: string[];
                /** Format: date-time */
                at: string;
                needs_gpu?: boolean;
                missing_files?: string[];
            };
        };
        HFRenderBody: {
            /** @description Seconds; the block's own by default. */
            duration?: number;
            /** @description 30 by default. */
            fps?: number;
            /** @description Values for the variables the block declares, by id. */
            variables?: Record<string, never>;
        };
        HFClip: {
            block: string;
            file: string;
            /** @description Where the file is on the server. */
            path: string;
            url: string;
            seconds: number;
            fps: number;
            frames: number;
            width: number;
            height: number;
            /** @description What the page reported while it was drawn; the video is written even then. */
            problems?: string[];
        };
        /** @description A part of the catalog as it is carried to another server or drawn in a browser. */
        MusicUserPart: {
            name: string;
            /** @enum {string} */
            source: "user" | "builtin";
            origin?: components["schemas"]["MusicPartOrigin"];
            /** @description The content of manifest.json (name, description, version, levels, cost_ms, manual, params, and `verse`, `hit` and `scene` when it has them). */
            manifest: Record<string, never>;
            /** @description The content of part.html. */
            fragment: string;
        };
        MusicDraftRepair: {
            /**
             * @description What was repaired: a colour literal turned into the design's variables, a font of its own turned into var(--display), Math.random() turned into a seeded generator.
             * @enum {string}
             */
            kind: "colour" | "font" | "clock" | "typo" | "size" | "cut" | "overlap";
            /** @description In how many places. */
            count: number;
        };
        MusicPart: {
            name: string;
            description: string;
            levels: string[];
            /** @description Milliseconds it costs to draw a frame at 1280x720 (measured). */
            cost_ms: number;
            /** @description Only used if the script names it (the fixed rule does not choose it). */
            manual?: boolean;
            /** @description The part draws example text of its own (a name, a button label, a title): the fixed rule of the script and the level substitution do not choose it. Worked out from a text parameter with a default or a block converted from HyperFrames, unless the manifest sets `fixed_copy` itself. */
            fixed_copy?: boolean;
            /** @description The part leaves what is behind it visible (it draws no opaque background over the whole frame), so a piece with a video behind it (`background`) may use it as its main part, an extra or a layer item. `false` when the part is not marked. */
            over_video: boolean;
            /** @description How much of each third of the frame the part paints opaque (the share of pixels with alpha of 0.5 or more, the largest of the first, the middle and the last frame of its check scene, drawn on a transparent page with no verse and no word hit). Measured with the drawing that measures `over_video`. Absent for a part nobody has measured: it is unknown, not empty. A server that lists them has `verse-legibility` in the `features` of the catalog. */
            bands?: {
                top: number;
                center: number;
                bottom: number;
            };
            /** @enum {string} */
            source: "builtin" | "user";
            origin?: components["schemas"]["MusicPartOrigin"];
            /**
             * @description Who draws the lyric when this is the main part of a piece: `page` (the default, also when absent) is the page's own layer, `own` is the part itself, which reads `window.__scene.lines`; the page then leaves `#verse` out.
             * @enum {string}
             */
            verse?: "page" | "own";
            /**
             * @description The same for the word hit (`#hit`/`#hitbg`). An extra part cannot declare `own` for either (`PUT /script` refuses it).
             * @enum {string}
             */
            hit?: "page" | "own";
            /** @description True when the part animates with a registered GSAP timeline (`window.__timelines`). The server draws it with the GSAP file installed by `scripts/get-gsap.sh`; a dashboard that cannot run a timeline previews it from the server (`previewPages`). */
            timeline?: boolean;
            /** @description How many pictures of an imported HyperFrames block the part carries inside (`data:` URLs); they keep their own colours and the design does not recolour them. Absent when none. */
            pictures?: number;
            /** @description Set on a scene written for one script piece of one piece; such parts are listed only with `include=scene` or `piece=`, read back with `GET /parts/{name}`, deleted with their piece and refused as the part of a script piece of another piece (`422`). */
            scene?: {
                piece?: string;
                script_piece?: string;
            };
            params: components["schemas"]["MusicParam"][];
        };
        /** @description Where a part of the user came from: the reference video that inspired it, or the HyperFrames block it was converted from (`source`). Kept in `origin.json` beside the part when its draft is approved; absent for the parts that come with the program and for the ones written by hand. */
        MusicPartOrigin: {
            /** @description The reference of the library (it may have been deleted since). */
            reference_id?: string;
            /** @description The title of the reference. */
            title?: string;
            /** @description The address of the video. */
            video?: string;
            /** @description The key frame the draft was inspired by, when it was. */
            frame?: string;
            /** @description True when a learning from a reference proposed the part. */
            learned?: boolean;
            learning_id?: string;
            /** Format: date-time */
            approved_at: string;
            /** @description `hyperframes` when the part is a block of HyperFrames converted by `veritmo parts import-hyperframes` (the part is named `hf-<block>`); absent otherwise. */
            source?: string;
            /** @description The name of the block it was made from. */
            block?: string;
            /** @description The version of HyperFrames the block came from, when it is known. */
            version?: string;
            /** @description The licence of the block (`Apache-2.0` for HyperFrames). */
            licence?: string;
            /** @description Where the block comes from. */
            url?: string;
            /** @description The pictures of the block embedded in the part as `data:` URLs (the block's `assets/`), when it has any. */
            files?: {
                name: string;
                /** @enum {string} */
                kind: "svg" | "png" | "jpeg" | "webp";
                bytes: number;
            }[];
        };
        MusicParam: {
            name: string;
            /** @enum {string} */
            type: "string" | "int" | "number" | "bool" | "enum";
            description?: string;
            /** @description The default value written as text (`3`, `true`, `allow`); `type` says how to read it. */
            default: string;
            min?: number;
            max?: number;
            max_length?: number;
            options?: string[];
            /** @description A script may change this parameter over a piece with `animate`. The part reads it on every frame; a parameter written into the page as text is never animatable. */
            animatable?: boolean;
        };
        MusicCharacter: {
            name: string;
            description: string;
            poses: string[];
            expressions: string[];
            /** @enum {string} */
            source: "builtin" | "user";
        };
        MusicBackground: {
            name: string;
            description: string;
            /** @enum {string} */
            source: "builtin" | "user";
        };
        /** @description A character or a background of the user's. */
        MusicLibraryItemPut: {
            /** @description The manifest as the library reads it from a folder (name, description, version and, for a character, width, height, anchor, poses, expressions and the defaults; for a background, file). */
            manifest: Record<string, never>;
            /** @description The text of each drawing by file name; every file must be named by the manifest. */
            files?: {
                [key: string]: string;
            };
        };
        /** @description The details of a piece that can be changed; every field is optional. */
        MusicPiecePatch: {
            title?: string;
            client?: string | null;
            prompt?: string | null;
            world?: string | null;
            device?: string | null;
            hook?: string | null;
        };
        MusicPieceRequest: {
            /** @description The music project that has the song. */
            project: string;
            track_id: string;
            /** @description The song's version (from 0). */
            variant: number;
            /** @enum {string} */
            style?: "typographic" | "illustrated";
            /** @enum {string} */
            level?: "simple" | "medium" | "advanced";
            /** @enum {integer} */
            fps?: 24 | 30 | 60;
            /** @description For example `1280x720`. */
            resolution?: string;
            /** @description The name of the dashboard making the request (as in `GenerationRequest`). */
            client?: string;
            /** @description The piece is for adults. Absent or `false`: it is not, unless the music project it comes from is (then it is). A server that does not keep content for adults answers `422` with the code `content_not_allowed`. A piece for adults is a `404` on every route that names it, and is left out of the lists, on a server that does not show them; its project carries `adult: true`, so its video and its runs are hidden like those of any project for adults. */
            adult?: boolean;
            design?: components["schemas"]["MusicDesign"];
            /** @description Identifier of a style (`/api/music-motion/presets`): the piece's design starts as the style's (that of `design`, if sent, takes precedence) and the fixed rule uses its parts and its rhythm. `422` if the style does not exist (nothing is created). Without `preset` the piece is made as usual. */
            preset?: string;
            /** @description The person's direction for the video: it is kept with the piece and read by the proposals that send no prompt of their own. `422` above 2000 characters. */
            prompt?: string;
            /** @description Hear when each word is sung (Whisper, on the CPU) instead of distributing the lyrics across the sections; `false` by default. If it cannot be done (no Whisper, no memory, a run in progress) the piece is created anyway with estimated timings and `words_note` says why. */
            transcribe?: boolean;
            /** @description The storyline of a plan (`POST /api/assist/plan` answers `world`, `device` and `hook`): where the video happens, one line. Kept with the piece; the design proposal and the scene writer read it so that the scenes belong to one film. */
            world?: string;
            /** @description The storyline's device: one of `type carries the argument`, `a character does the work`, `one object across the song`, `life before and after`, `a number lands`, `the result first`, `a question the song answers`. `422` for any other. Kept with the piece and read by the design and script proposals and the scene writer. */
            device?: string;
            /** @description The storyline's hook, what the first two seconds show: read by the script proposal and by the scene writer for the first piece. */
            hook?: string;
            /** @description The id of a `ready` reference of the library (`/api/music-motion/references`): its rhythm sheet reaches the design and the script proposals (the fixed rule aims the pieces of each third of the song at its median shot of that third), and its shots reach the scene writer. It is kept with the piece. `422` unless it exists and is ready (nothing is created). */
            reference?: string;
            separate?: components["schemas"]["MusicSeparate"];
        };
        /** @description Only with `transcribe`: whether the voice is separated from the song before its words are heard. `"auto"` (the default) separates it when the voice separator (`demucs`, installed with `bash scripts/get-demucs.sh --build`) is installed and fits in memory, and hears the mix, saying why in `words_note`, when it is not; `true` always separates it and answers `503` with the reason when it cannot (nothing is created); `false` never uses it. Measured on ten distinct songs, separating the voice and moving the heard words onto its attacks lifted the words within 50 ms of an attack by 33.7 points on the median song at 1.22 times the length of the song (see `docs/MUSIC_MODE_MOTION.md`, "Timing the words"). The separated voice (16 kHz, mono) is kept with the piece as `vocals-16k.wav` and used again when the words are heard again; a voice that is heard in less than 5 % of the song counts as none and the mix is heard instead. Any other value is `422`. */
        MusicSeparate: boolean | ("auto" | "true" | "false");
        MusicWordsRequest: {
            words: {
                /** @description The position of the word in `song_map.words`. */
                index: number;
                /** @description Where the word starts, in seconds of the song. */
                start: number;
                /** @description Where it ends; without it the word keeps its length. */
                end?: number;
            }[];
        };
        PartDraft: {
            id: string;
            /** @enum {string} */
            state: "writing" | "ready" | "failed";
            /** @description What the part has to do. */
            request: string;
            /** @description Whether it was requested with an image. */
            with_picture: boolean;
            /** @description Where the image came from: `upload` or `reference:<id>/<frame>`; absent without an image. */
            source?: string;
            /** @description The look of the image, written by the vision model. */
            description?: string;
            /** @description Attempts the assistant made on this job (up to 3). */
            attempts: number;
            /** @description A scene draft: what the program repaired in the last answer before the checks (colour literals, a font of its own, Math.random()). Absent when nothing was repaired. */
            repairs?: components["schemas"]["MusicDraftRepair"][];
            /** @description The part's name, when it is `ready` (for a scene, decided by the server as soon as it starts). */
            name?: string;
            /** @description Set on a draft asked for with `scene`. */
            scene?: {
                piece?: string;
                script_piece?: string;
            };
            /** @description The idea the scene was asked for with. */
            brief?: string;
            /** @description What the request asked of the review (absent: none); a retry keeps it. */
            review_ask?: {
                min?: number;
                attempts?: number;
            };
            review?: components["schemas"]["PartDraftReview"];
            /** @description What failed on the last attempt. */
            problems: string[];
            /** @description What the checks let pass but the person should know, on a `ready` draft: an `{{asset:name}}` slot the theme of the design has no drawing for (the slot is empty). */
            warnings?: string[];
            /** @description Why it is `failed`. */
            error?: string;
            /** Format: date-time */
            created_at: string;
            /** @description Names of the preview frames. */
            preview: string[];
            /** @description The text of manifest.json (in the read of one). */
            manifest?: string;
            /** @description The text of part.html (in the read of one). */
            fragment?: string;
            /**
             * @description `learned` when a learning from a reference proposed it; absent when it was asked for by hand.
             * @enum {string}
             */
            origin?: "learned";
            /** @description The learning that proposed it (with `origin` `learned`). */
            learning_id?: string;
            /** @description The model the person chose to write it; absent when the routing's own was used. A retry keeps it. */
            model?: string;
            /** @description The saved provider the person chose to write it instead of the routing; absent when the routing's own was used. A retry keeps it. */
            provider?: string;
            /** @description The name of the part whose text the assistant is changing (a draft asked for with `request`, `manifest` and `fragment`); that name may be kept. */
            replaces?: string;
            /** @description The reference whose video inspired it (it may have been deleted since). */
            reference_id?: string;
            /** @description The title of that reference. */
            video_title?: string;
            /** @description The address of that video. */
            video?: string;
        };
        /** @description The grade of a draft by the vision model against the scene rubric (`docs/MUSIC_MODE_MOTION.md` prints it; the writer reads the same one). The model sees the draft's frames tiled in one picture and answers, in one call, a 0 to 3 score and a note for each of the six criteria; the score is their sum scaled to 10 and rounded, not taken from the model. Reviews made before 2026-11-15 scored each criterion from 0 to 2. */
        PartDraftReview: {
            score?: number;
            /** @description The sentences the reviewer wrote first, one per frame, as a stranger would say what is there, naming every object. Absent when the reviewer gave none. */
            frames?: string[];
            /** @description What the reviewer said of each criterion of the rubric. The metaphor's score is at most 1 when a frame's sentence says the object could not be told (the whole word shape, shapes, bars, blob, abstract or unclear) and the world of the video does not name it. */
            criteria?: {
                /** @enum {string} */
                id: "metaphor" | "lyric" | "accent" | "motion" | "frame" | "people";
                score: number;
                note?: string;
            }[];
            /**
             * @description `pass` from 7, `weak` 5 and 6, `fail` under 5; absent when `error` is set.
             * @enum {string}
             */
            verdict?: "pass" | "weak" | "fail";
            /** @description Concrete fixes, up to five. */
            notes?: string[];
            model?: string;
            /** @description Every version that was reviewed, in order, when the draft was rewritten from its review: the climb. The version left `ready` is the best one. */
            attempts?: {
                score?: number;
                verdict?: string;
                notes?: string[];
            }[];
            /** @description Why there is no grade (no vision model, it failed or answered nothing readable); the draft is still `ready`. */
            error?: string;
        };
        PartDraftRequest: {
            /** @description Between 1 and 500 characters. Required, except with `scene` (then optional: it is the idea when there is no `scene.brief`). */
            request?: string;
            /** @description Asks for the draft to be graded by the vision model of the `check` task after its previews are drawn: `true` (a review), `false` (none, even if the setting `music_motion.review_drafts` is on) or `{min, attempts}`: with `min` (1 to 10) a draft that scores under it is rewritten with the reviewer's notes as the problem, up to `attempts` times (2 by default, at most 3); the best version is left `ready`. A form field `review` (and `review_min`, `review_attempts`) in multipart. Without a vision model, a consent or a provider problem on the `check` route it is refused before anything is created (`503`, `400 consent_required`...); `422` for `min` or `attempts` out of range. */
            review?: boolean | {
                min?: number;
                attempts?: number;
            };
            /** @description Asks for a scene written for one script piece of one piece (JSON body only): the server builds the input from the saved piece. */
            scene?: {
                /** @description A music-motion piece id. */
                piece: string;
                /** @description The id of a script piece of that piece's script (ids are kept when the script is saved). */
                script_piece: string;
                /** @description The idea or metaphor to draw; empty lets the writer choose. */
                brief?: string;
            };
            /** @description A reference from the library, to use one of its frames. */
            reference_id?: string;
            /** @description One of that reference's `analysis.frames`. */
            frame?: string;
            /** @description With `fragment`, instead of `request`: makes the draft from these files with no assistant. */
            manifest?: string;
            fragment?: string;
            /** @description An installed model (see `GET /api/assist/models`) that writes the part; `422` if it is not installed. Without it, the routing's own. */
            model?: string;
            /** @description The id of a saved provider (`GET /api/providers`) that writes the part instead of the routing, for this draft only; `model` then names one of its models. `400 consent_required` if it is remote and not consented, `400` if unknown. */
            provider?: string;
        };
        PartDraftPut: {
            manifest: string;
            fragment: string;
        };
        MotionColour: {
            /** @description Color as #rrggbb. */
            hex: string;
            /** @description Share of the pixels it covers, 0 to 1. */
            share: number;
        };
        MotionAnalysis: {
            /** @description Seconds. */
            duration: number;
            fps: number;
            width: number;
            height: number;
            /** @description Names of the key frames (between 12 and 24 when possible), in order. */
            frames: string[];
            /** @description The five dominant colors of the whole video. */
            colours: components["schemas"]["MotionColour"][];
            /** @description Those of each third of the video. */
            thirds: components["schemas"]["MotionColour"][][];
            /** @description Shot changes. */
            cuts: number;
            /** @description Mean duration of a shot, in seconds. */
            mean_shot: number;
            /** @description Estimated tempo of the audio (bpm); absent without sound or without a clear beat. */
            tempo?: number;
            /** @description Estimated key of the audio; absent without sound or without a clear key. */
            key?: string;
            /** @description The look of the video, written by the vision model; absent if there is no model. */
            description?: string;
            /** @description Why there is no description. */
            description_note?: string;
            /** @description The shots of the video: their boundaries are the hard cuts found with a scene-change filter and the content changes found by comparing small grey pictures twice a second (a word swapped on the same background), shots under 0.4 s merged into the one before, at most 600. Absent on a reference analysed before shots existed, until its breakdown is run. */
            shots?: components["schemas"]["MotionShot"][];
            rhythm?: components["schemas"]["MotionRhythm"];
            /** @description The rhythm sheet as one short paragraph, the same text for the same sheet; it is what the proposals read. */
            rhythm_text?: string;
            /**
             * @description Where the reading of the shots by the vision model is. `skipped` (with the reason in `breakdown_note`) when no model is available, `failed` when a minor appeared, the model declined or something broke.
             * @enum {string}
             */
            breakdown_state?: "pending" | "reading" | "done" | "skipped" | "failed";
            /** @description Why the reading was skipped or failed. */
            breakdown_note?: string;
        };
        MotionShot: {
            index: number;
            /** @description Seconds from the start of the video. */
            start: number;
            end: number;
            /** @description How much the picture moves in the shot, from 0 (still) to 1; under 0.02 counts as static. */
            motion: number;
            /**
             * @description How the shot starts: `cut` (a hard cut) or `change` (the picture changed without a cut, a word swapped on the same ground). Absent for the first shot and on shots measured before the kinds existed (read as `cut`).
             * @enum {string}
             */
            kind?: "cut" | "change";
            /** @description Its dominant colour (#rrggbb). */
            colour?: string;
            /** @description Whether the boundary that starts the shot falls within 60 ms of a beat of the grid at the sheet's `beat_phase`; absent for the first shot and when the audio has no clear tempo. */
            beat_cut?: boolean;
            read?: components["schemas"]["MotionShotReading"];
        };
        /** @description What the vision model saw in a shot (up to 40 shots are read). `subject` is `unknown` when it could not say. */
        MotionShotReading: {
            /** @enum {string} */
            subject: "typography" | "figure" | "chart" | "ui" | "photo" | "abstract" | "empty" | "unknown";
            /** @enum {string} */
            text: "none" | "word" | "line" | "block" | "unknown";
            /** @enum {string} */
            text_size: "small" | "medium" | "huge" | "unknown";
            /** @enum {string} */
            entrance: "cut" | "fade" | "slide" | "scale" | "letter" | "word" | "unknown";
            /** @enum {string} */
            camera: "static" | "zoom" | "pan" | "shake" | "unknown";
            /** @description Why the reading is unknown. */
            note?: string;
        };
        /** @description The sheet made from the shots. */
        MotionRhythm: {
            /** @description Shot boundaries (hard cuts and content changes) per minute in each third of the video. */
            cuts_per_minute: number[];
            /** @description How many of those boundaries are content changes, per minute in each third. */
            changes_per_minute?: number[];
            /** @description The share of the boundaries that are hard cuts: low for a typographic video, high for a live-action one. */
            hard_cut_share?: number;
            /** @description Seconds; absent when the video has no cut. */
            first_cut?: number;
            burst?: components["schemas"]["MotionBurst"];
            hold?: components["schemas"]["MotionHold"];
            longest_shot: number;
            median_shot: number;
            median_shot_by_third: number[];
            /** @description The share of the boundaries on the beat, among those whose beat is known; absent without a tempo. Chance is about 0.3. */
            beat_cut_share?: number;
            /**
             * @description How far, in beats, the grid `beat_cut_share` is measured against sits from the tracked one: chosen among 0, a quarter, a half and three quarters as the one that puts most boundaries on the beat, only with at least 8 boundaries in the tracked span. Absent when it is the tracked grid.
             * @enum {number}
             */
            beat_phase?: 0.25 | 0.5 | 0.75;
            static_share: number;
            /** @description Only when the shots were read: the share of the read shots made of text filling the frame. */
            text_led_share?: number;
            /** @description Only when read: how many shots had the text enter each way. */
            entrances?: {
                [key: string]: number;
            };
            /** @description Only when read: how many shots showed each subject. */
            subjects?: {
                [key: string]: number;
            };
        };
        /** @description The window of 10 seconds with most cuts; absent with fewer than two cuts. */
        MotionBurst: {
            start: number;
            end: number;
            cuts: number;
        };
        /** @description The longest shot after the first third. */
        MotionHold: {
            start: number;
            end: number;
        };
        MotionBreakdownRequest: {
            /** @description Whether the vision model reads the shots after they are found; `true` by default. */
            read?: boolean;
        };
        MotionReference: {
            id: string;
            title: string;
            notes?: string;
            tags: string[];
            /** @description The YouTube address; absent on an uploaded video. */
            source?: string;
            /** @enum {string} */
            state: "analysing" | "ready" | "failed";
            /** @description The reason when `state` is `failed`. */
            error?: string;
            /** Format: date-time */
            created_at: string;
            analysis?: components["schemas"]["MotionAnalysis"];
        };
        MotionReferenceRequest: {
            /** @description Address of a YouTube video. */
            url?: string;
            /** @description Up to 120 characters; by default the video's title. */
            title?: string;
            /** @description Up to 2000 characters. */
            notes?: string;
            /** @description Up to 10 tags of up to 40 characters. */
            tags?: string[];
        };
        MotionReferencePatch: {
            title?: string;
            notes?: string;
            tags?: string[];
        };
        MotionPreset: {
            id: string;
            name: string;
            /** @description The reference it came from (it may no longer exist). */
            reference_id?: string;
            /** Format: date-time */
            created_at: string;
            design: components["schemas"]["MusicDesign"];
            /** @description How long a script piece lasts, in seconds (between 2 and 15). */
            rhythm: number;
            /** @description Catalog parts that suit it; empty means all the usual ones. */
            parts: string[];
            /** @description What had to be changed in the video's colors for the design to be valid. */
            adjustments: string[];
            /**
             * @description `learned` when a learning from a reference kept it; absent when it was made by hand.
             * @enum {string}
             */
            origin?: "learned";
        };
        LearnRequest: {
            /**
             * @description How far from what exists a proposal has to be to count as new. `normal` by default.
             * @enum {string}
             */
            strictness?: "low" | "normal" | "high";
        };
        Learning: {
            id: string;
            reference_id: string;
            /** @enum {string} */
            state: "running" | "ready" | "failed";
            /** @description Why it is `failed`. */
            reason?: string;
            /** @enum {string} */
            strictness: "low" | "normal" | "high";
            /** Format: date-time */
            created_at: string;
            /** Format: date-time */
            finished_at?: string;
            /** @description The styles it kept (they are in `GET /api/music-motion/presets`). */
            styles: components["schemas"]["LearnedItem"][];
            /** @description The drafts of parts it made (they are in `GET /api/music-motion/part-drafts` until approved). */
            part_drafts: components["schemas"]["LearnedItem"][];
            /** @description What it did not make because it is too similar to what exists. */
            discarded: components["schemas"]["LearnDiscarded"][];
            /** @description What it could not do and why (what is missing). */
            skipped: components["schemas"]["LearnSkipped"][];
        };
        LearnedItem: {
            /** @description The id of the style or of the draft. */
            id: string;
            name: string;
            novel: boolean;
            similar_to?: components["schemas"]["LearnSimilar"];
            /** @description `ready` for a style; the state of the draft (`writing`, `ready`, `failed`) for a part; `gone` when it no longer exists. */
            state: string;
            /** @description Why a draft is `failed`. */
            reason?: string;
        };
        LearnSimilar: {
            /**
             * @description A style, a part of the catalog or a draft.
             * @enum {string}
             */
            kind: "style" | "part" | "draft";
            id?: string;
            name: string;
            /** @description From 0 (the same) to 1 (nothing in common). */
            distance: number;
            reason: string;
        };
        LearnDiscarded: {
            /** @enum {string} */
            kind: "style" | "part";
            name: string;
            /** @description The sentence of a part idea. */
            idea?: string;
            /** @description Always false here. */
            novel: boolean;
            similar_to: components["schemas"]["LearnSimilar"];
            reason: string;
        };
        LearnSkipped: {
            /** @description `style`, `parts` or `part <name>`. */
            what: string;
            reason: string;
        };
        MotionPresetRequest: {
            reference_id?: string;
            /** @description By default, the reference's title. */
            name?: string;
            /** @description Changes, for this call only, the assistant provider that chooses the parts. */
            provider?: string;
            /** @description Without `reference_id`: the design of the style (validated as a whole design). */
            design?: components["schemas"]["MusicDesign"];
            /** @description Without `reference_id`: how long a piece lasts, in seconds (2 to 15). */
            rhythm?: number;
            /** @description Without `reference_id`: catalog parts, without repeats, at most 8. */
            parts?: string[];
        };
        MotionPresetPut: {
            name: string;
            design: components["schemas"]["MusicDesign"];
            rhythm: number;
            parts: string[];
        };
        MusicPiece: {
            id: string;
            /** @enum {string} */
            state: "draft" | "queued" | "running" | "done" | "failed";
            /** @description 0 to 100. */
            progress: number;
            title?: string;
            /** @description The piece is for adults (see `MusicPieceRequest.adult`). It becomes true by itself when the piece keeps a background that is: a video copied from a generation marked `adult`, or uploaded with `?adult=true`. */
            adult: boolean;
            source: {
                project: string;
                track_id: string;
                variant: number;
            };
            style: string;
            level: string;
            fps: number;
            width: number;
            height: number;
            client: string;
            /** Format: date-time */
            created_at: string;
            run_id?: string;
            estimate?: components["schemas"]["MusicEstimate"];
            /** @description The video's address, when done. */
            video?: string;
            error?: string;
            /** Format: int64 */
            size_bytes: number;
            design?: components["schemas"]["MusicDesignStored"];
            script?: components["schemas"]["MusicScript"];
            /** @description The style the piece started from, if it was made with one (later changes to the style do not touch it). */
            preset?: string;
            /** @enum {string} */
            script_source?: "assistant" | "fallback" | "user";
            /** @description For a fallback script: the pieces that still use a part the fixed rule chose (no scene of their own). Absent for any other script. */
            fallback_pieces?: string[];
            /** @description The direction the proposals read when they send none. */
            prompt?: string;
            /** @description The storyline of the plan the piece was made from: where the video happens (absent for a piece made without a plan; the first scene written for it may fill it). */
            world?: string;
            /** @description The storyline's device (absent without a plan). */
            device?: string;
            /** @description The storyline's hook (absent without a plan). */
            hook?: string;
            /** @description The reference the piece follows the rhythm of, when it names one. */
            reference?: string;
            /** @description The clip of the piece that is the person's own video (a lyric video made with `POST /api/projects/{id}/songs/own-video`): its item of the video track is `locked`, the rendered video has its original sound and the recipe names it as a source to bring. Absent for any other piece. */
            own_video?: string;
            proposal?: components["schemas"]["MusicProposal"];
            scenes?: components["schemas"]["MusicSceneBatch"];
            review?: components["schemas"]["MusicPieceReview"];
            song_map?: components["schemas"]["SongMap"];
            /** @description Why the words were not heard when they were requested, how they were timed when it was not by token (a model with no timestamp preset), and why the voice was not separated or a kept stem was not used, and, when the separated voice matched fewer than 75 % of the written words and the mix was kept because it matched more, both counts (only in the response that causes it). */
            words_note?: string;
            /** @description The user edited the script and it was kept, but it may need adjusting to the new sections (only in the `transcribe` response). */
            script_warning?: string;
            /** @description Advice about the saved script, worked out on every read (only in `GET /api/music-motion/pieces/{id}`, when the piece has a script): the pieces whose verse is drawn on a band their main part occupies. See `MusicVerseNote`. A server that answers it lists `verse-legibility` in the `features` of the catalog. */
            verse_notes?: components["schemas"]["MusicVerseNote"][];
        };
        /** @description The last proposal written in the background (`what: all` or `async: true`). One that was running when the server stopped reads as `failed`. */
        MusicProposal: {
            /**
             * @description `waiting` while a run is queued or active and the assistant needs its memory (up to 15 minutes, then it falls back with the reason); `writing`; `done`; `failed`.
             * @enum {string}
             */
            state: "waiting" | "writing" | "done" | "failed";
            /** @enum {string} */
            what: "design" | "script" | "all";
            model?: string;
            /** @description The provider asked for on the request; absent when the routing's own wrote. */
            provider?: string;
            /** Format: date-time */
            started_at: string;
            /** Format: date-time */
            finished_at?: string;
            /** @enum {string} */
            design_source?: "assistant" | "fallback";
            design_fallback_reason?: string;
            /** @description What the program changed in the assistant's design: when the assistant's second answer is refused only for the accent's contrast, the accent's lightness is moved (hue and chroma kept) to reach 3:1 on every mode in use instead of asking a third time, e.g. `accent #d48806 adjusted to #8f5a00 for 3:1 contrast on the light mode`. Absent for nothing changed. */
            design_note?: string;
            /** @enum {string} */
            script_source?: "assistant" | "fallback";
            script_fallback_reason?: string;
            /** @description The pieces of a fallback script, all of them. */
            script_fallback_pieces?: string[];
            /** @description As in the synchronous answer. */
            notes?: string[];
            error?: string;
        };
        MusicEstimate: {
            /** @description Forecast of how long the drawing takes on this machine. */
            seconds: number;
            /** @description Always `true`: it is a forecast, not a promise. */
            estimate: boolean;
            frames: number;
            /** @description Whether it was scaled with how long the previous drawings took. */
            corrected: boolean;
            factor: number;
        };
        MusicDesign: {
            /** @description Dark hexadecimal color: the background of a dark section and the text of a light one. */
            dark: string;
            /** @description Light hexadecimal color. */
            light: string;
            /** @description Paints each verse's keyword; minimum 3:1 contrast with the background of the modes used. */
            accent: string;
            /** @description Typeface of the large words (one of the catalog's `fonts`). */
            display: string;
            body: string;
            /** @enum {string} */
            default_mode: "dark" | "light";
            /** @description The mode of each section tag, in lowercase. */
            modes?: {
                [key: string]: "dark" | "light";
            };
            /** @description The visual idea each scene returns to (up to 200 characters). */
            concept: string;
            /** @description `false` shows every line of the verse whole. By default a line of more than six timed words is shown in groups, one at a time: 2 to 3 words in a section of the top third of energy, 3 to 5 in the middle third, 4 to 6 in the bottom third, breaking at punctuation or at a pause of 150 ms or more; a group opens 0.2 s before its first word and is removed 0.12 s after its last, or when the next opens. */
            verse_groups?: boolean;
            verse_layout?: components["schemas"]["MusicVerseLayout"];
            /**
             * @description How the verse is marked as it is sung: `plain` (the default and if missing: the words appear and the key one is in the accent color), `highlight` (the word being sung gets a background in the accent color and stays marked), `karaoke` (those already sung switch to the accent color) or `glow` (each word in the text color with a soft glow and a halo, no background).
             * @enum {string}
             */
            verse_style?: "plain" | "highlight" | "karaoke" | "glow";
            /**
             * @description What the word hit looks like: `plain` (the default and if missing), `metal` (metallic letters with a shine that crosses them) or `glow` (letters in the accent color with light around them); in `metal` and `glow` the letters enter one after another.
             * @enum {string}
             */
            hit_style?: "plain" | "metal" | "glow";
            theme?: components["schemas"]["MusicTheme"];
            /** @description The crossfade between the pieces of the script, in seconds (0, the default and if missing: hard cuts). A script piece may set its own (`MusicScriptPiece.transition_seconds`, the join into that piece). The video dissolves for that long on every join and each piece is drawn that long more, so the pieces still land on the song; the pages are not affected. Advice: 0 on a piece that lands on a word hit, 0.2 to 0.4 elsewhere. */
            transition_seconds?: number;
        };
        /** @description What a piece shares across its pages (`design.theme`, a server that has it lists `theme` in the catalog's `features`). It is injected in every page of the render and of the preview, so both draw the same. */
        MusicTheme: {
            /** @description A stylesheet injected after the page's own one: it may restyle `#verse` and `#hit`, define the glow and the type scale and add `@font-face` from `data:` URLs. Refused with `422 design.theme.css: ...` when it has `@import`, a `url(` that is not `data:`, `expression(`, `behavior:`, `javascript:` or `<`. */
            css?: string;
            /** @description Small SVG drawings by name (`^[a-z][a-z0-9_]{0,31}$`; no script, foreignObject, event handler or outside reference). A part reads `window.__theme.assets[name]` or places one with the slot `{{asset:name}}` in its fragment (an unknown name leaves the slot empty and a draft warns of it). */
            assets?: {
                [key: string]: string;
            };
            /** @description Four corner labels (up to 40 characters each) the `hud-chrome` part draws; a script piece's design override may replace them (`MusicDesignOverride.hud`). */
            hud?: {
                tl?: string;
                tr?: string;
                bl?: string;
                br?: string;
            };
        };
        MusicThemeHud: {
            tl?: string;
            tr?: string;
            bl?: string;
            br?: string;
        };
        MusicDesignStored: {
            design: components["schemas"]["MusicDesign"];
            /** @enum {string} */
            source: "assistant" | "fallback" | "user";
            /** @description Why the design is a fallback; absent otherwise. */
            fallback_reason?: string;
            /** @description What the program changed in the assistant's design (the accent's lightness, to reach the contrast); absent for nothing. */
            note?: string;
            /** @description Whether the user set it: a new proposal does not overwrite it unless asked to. */
            edited: boolean;
            /** @description Only in the answer of `PUT .../design`, when the default mode or the modes of the sections changed while the script has pieces with a `mode` of their own that differs from the design's: how many. Nothing is changed; clear the `mode` of those pieces (`PUT .../script`) to make them follow the design. */
            notice?: string;
        };
        ClientLabel: {
            name: string;
            /** @description `#rrggbb`: the one the owner set, or the default one worked out from the name (see `PUT /api/clients/{name}`). */
            color: string;
            counts: {
                projects: number;
                animations: number;
                generations: number;
                image_edits: number;
                video_edits: number;
                model_generations: number;
            };
            /** @description The sum of the counts. */
            total: number;
            /** @description RFC 3339: the latest creation or update among the items with this label. */
            last_used: string;
        };
        /** @description Advice, never a refusal: nothing is moved or refused because of it, and a script with no `verse_layout` is drawn as it always was. A note about a piece (`piece`, `part`, `band`, `share`, `free`) says its verse is drawn on a band (`top`, `center` or `bottom`: its `verse_layout`, the piece's own over the design's, or the bottom) that its main part paints opaque by 0.2 or more and that has a clear band to move to: `free` is the band the part leaves clearest (below 0.1). A part made to fill the frame gives no note. A note about a track item (`item`, `band`, `contrast`) says its clip leaves the accent under 3:1: for an item with a `scrim` of its own, with that scrim; for one without, even with the local scrim of 0.8 the render lays over the verse's band. A part nobody has measured (no `bands` in the catalog) and a piece with no verse give no note. */
        MusicVerseNote: {
            piece?: string;
            item?: string;
            part?: string;
            /** @enum {string} */
            band: "top" | "center" | "bottom";
            share?: number;
            /** @enum {string} */
            free?: "top" | "center" | "bottom";
            contrast?: number;
        };
        /** @description What `PUT /api/music-motion/pieces/{id}/script` answers: the saved script, with its own fields at the top level, and the advice about it. */
        MusicScriptAnswer: components["schemas"]["MusicScript"] & {
            verse_notes?: components["schemas"]["MusicVerseNote"][];
        };
        MusicScript: {
            /** @enum {integer} */
            version: 1;
            pieces: components["schemas"]["MusicScriptPiece"][];
            /** @description The part the chorus comes back to (the one every chorus piece uses): the script proposal names it, the fixed rule sets it to the part of the first chorus piece. Optional; nothing refuses a script that has none or whose chorus pieces differ. */
            home?: string;
            /**
             * @description The video track: clips played behind the pieces, in the time of the song, in order and without overlapping (a gap is drawn in the colour of the design's background).
             *     An item can span several pieces and a piece can have several items. The `background` of a piece is a shorthand for the item `bg-<piece id>` over that piece:
             *     it is converted when the script is saved and is never returned. Refused with `422` naming the item for a clip the piece does not keep, a part of the clip past its end,
             *     a speed out of range, items out of order or overlapping, one outside the song, a repeated id or more than 64 items, and for a piece that touches an item and has a part
             *     that is not marked `over_video`. A script without `video` is drawn as always. A server that has it lists `video-track` in the `features` of `GET /api/music-motion/catalog`.
             */
            video?: components["schemas"]["MusicVideoItem"][];
            /**
             * @description Lanes of parts drawn over the sequence of pieces, in this order (the last on top, over the parts of the pieces and under the verse and the word hit).
             *     Each item is drawn in the page of every piece its range touches, and is visible only between its `start` and `end`. A part reads its time as
             *     seconds from the item's `start`, so one that draws from `t` carries on across the cuts (the beat clock of a part is still the piece's own).
             *     Refused with `422`, naming the layer and the item, for a part that is not in the catalog, bad parameters, an empty range or one outside the song,
             *     items of one lane that overlap (they follow one another, in order), a repeated layer id, more than 4 layers or 32 items in a layer, and a piece whose
             *     page would draw the same part twice (as its main part, an extra or another item) or more than 8 parts. A script without `layers` is drawn as always.
             */
            layers?: components["schemas"]["MusicLayer"][];
        };
        MusicVideoItem: {
            /** @description Lower case letters, digits and dashes; unique in the track. */
            id: string;
            /** @description A video the piece keeps (see `GET /api/music-motion/pieces/{id}/backgrounds`). */
            clip: string;
            /** @description Second of the song where the item starts. */
            start: number;
            /** @description Second of the song where it ends. */
            end: number;
            /** @description Second of the file where the part it plays starts (default 0). */
            clip_start?: number;
            /** @description Second of the file where the part ends (default the end of the file). */
            clip_end?: number;
            /** @description How fast the part plays. Without it the part is slowed to fill the item by at most 2x; a part that is still short repeats from its start. */
            clip_speed?: number;
            /** @description How much of the design's background colour is laid over the video so the verse reads (default 0.3). */
            scrim?: number;
            /** @description The crossfade into this item from the one before it when the two touch (never longer than the shorter of them). Without it, a cut. */
            transition_seconds?: number;
            /** @description The item of the person's own video in a lyric video: it runs from second 0 of the song at speed 1 and `PUT .../script` refuses (`422` naming the item) to move, trim or re-speed it, to change its clip, to drop it or to lengthen it past the song or the video; its `scrim` may change and its `end` may be shorter. Only `POST /api/projects/{id}/songs/own-video` makes a locked item (a script that marks one is refused). Proposals keep it. */
            locked?: boolean;
        };
        /** @description Where the verse is drawn and how large. A value out of range or unknown is `422` naming the field; without it the verse is drawn where it always was (bottom, centred, scale 1). */
        MusicVerseLayout: {
            /** @enum {string} */
            position?: "top" | "center" | "bottom";
            scale?: number;
            /** @enum {string} */
            align?: "left" | "center" | "right";
        };
        MusicLayer: {
            /** @description Lower case letters, digits and dashes, up to 24 characters; unique in the script. */
            id: string;
            items: components["schemas"]["MusicLayerItem"][];
        };
        /** @description What a layer draws between `start` and `end`: a part (`part`) or a whole HyperFrames block (`block`, a name of `GET /api/hyperframes/blocks`), never both. A block is drawn inside the page of every piece the range touches, over what is under it and under the layers above and the verse, and its own timeline is sought to the seconds from `start`; `params` are then the values of the variables it declares. A block that is not in the catalog, failed its checks or lacks the libraries is refused when the script is saved (`422`, naming it); a block item cannot `animate`. */
        MusicLayerItem: {
            /** @description A part of the catalog. Absent when the item is a block. */
            part?: string;
            /** @description A HyperFrames block. Absent when the item is a part. */
            block?: string;
            params?: {
                [key: string]: unknown;
            };
            /** @description Song seconds. */
            start: number;
            /** @description Song seconds, after `start` and not after the end of the song. */
            end: number;
            animate?: components["schemas"]["MusicAnimate"];
        };
        /** @description A piece is made from a part of the catalog (`part`) or is a 3D scene drawn by Blender (`blender`), never both. A 3D piece has no `part`, `params`, `animate`, `with`, `design`, `mode`, `lines`, `hit`, `stage` or `background` (`422` naming the piece and the field). */
        MusicScriptPiece: {
            id: string;
            start: number;
            end: number;
            section?: string;
            /** @description The part of the catalog the piece is made from; empty for a 3D piece. */
            part?: string;
            /** @description Makes the piece a 3D scene: Blender draws it as a scene of the piece's project, for the length of the piece, following the song's tempo (a key may be in beats: `beat`, counted from the start of the piece) and the song's design (`bg`, `fg`, `accent` colours and the `display`/`body` fonts when the design has one in the server's pack); no font files. The description is checked like a hand-written one when the script is saved and when it renders (`422` naming the piece and each fault by its place in the JSON). It is returned by `GET` of the piece and of the script. */
            blender?: {
                /** @description The JSON of a scene (contract version 1 of the Blender engine). */
                description: {
                    [key: string]: unknown;
                };
            };
            params?: {
                [key: string]: unknown;
            };
            animate?: components["schemas"]["MusicAnimate"];
            /**
             * @description Optional. Absent, the piece is drawn in the mode the design gives its section (`modes`, then `default_mode`), so a design that changes is followed by the piece. The proposals write none.
             * @enum {string}
             */
            mode?: "dark" | "light";
            /** @description The crossfade into this piece from the one before (0 is a cut); without it, the design's `transition_seconds`. Ignored on the first piece. */
            transition_seconds?: number;
            lines?: components["schemas"]["MusicScriptLine"][];
            hit?: components["schemas"]["MusicScriptHit"];
            stage?: components["schemas"]["MusicStage"];
            background?: components["schemas"]["MusicPieceBackground"];
            /** @description Extra parts drawn alongside the main one, on top and in this order (up to three, without repeating any part of the piece): for example a year bar that stays while the main screen changes. */
            with?: components["schemas"]["MusicPartRef"][];
            design?: components["schemas"]["MusicDesignOverride"];
        };
        MusicBackgroundMade: {
            name: string;
            seconds: number;
            width: number;
            height: number;
            fps: number;
        };
        /** @description The video a piece plays behind everything it draws. `clip` is a background the piece keeps (see `GET /api/music-motion/pieces/{id}/backgrounds`); `clip_start`, `clip_end` and `clip_speed` mean what they mean in a scene of `scenes.yaml` (the part of the file in seconds, `clip_end` after `clip_start`, a speed from 0.25 to 4; a part shorter than the piece is slowed by at most 2x and then repeated, a longer one is cut); `scrim` (0 to 0.8, default 0.3) is how much of the design's background colour is laid over the video so the verse reads. A 3D piece cannot have one, and every part of the piece (main, `with` and the items of the layers that show in it) must be marked `over_video` in the catalog: `422` naming the piece and the field otherwise, for a clip the piece does not keep or a part of the clip past its end. */
        MusicPieceBackground: {
            clip: string;
            clip_start?: number;
            clip_end?: number;
            clip_speed?: number;
            scrim?: number;
        };
        MusicPartRef: {
            part: string;
            params?: {
                [key: string]: unknown;
            };
            animate?: components["schemas"]["MusicAnimate"];
        };
        MusicKeyframe: {
            /** @description Seconds from the start of the piece. */
            t: number;
            /** @description A value the parameter accepts as a static one. */
            value: unknown;
            /**
             * @description How the value travels from this keyframe to the next.
             * @default linear
             * @enum {string}
             */
            ease: "linear" | "in" | "out" | "in-out" | "step";
        };
        /**
         * @description Parameters that change over the piece: a parameter name (of a part whose manifest marks it `animatable`) to its keyframes, with `t` strictly
         *     increasing inside the piece. Between two keyframes a number is interpolated with the ease of the earlier one (`linear`; `in` and `out` are
         *     cubic; `in-out`; `step` holds), integer parameters are rounded; any value that is not a number is held until the next keyframe. Before the
         *     first keyframe and after the last the value is the nearest one. Refused with `422`, naming the piece and the parameter, for a parameter that
         *     is not animatable, no keyframe, `t` outside the piece or not increasing, an unknown ease, or a value outside the parameter's limits.
         */
        MusicAnimate: {
            [key: string]: components["schemas"]["MusicKeyframe"][];
        };
        /** @description Design fields that this piece overrides for itself (another palette for an era). The result is validated as a whole design and, if it is not valid, the script is rejected naming the piece and the field. Without it, the piece uses the song's design. */
        MusicDesignOverride: {
            dark?: string;
            light?: string;
            accent?: string;
            display?: string;
            body?: string;
            /** @enum {string} */
            verse_style?: "plain" | "highlight" | "karaoke" | "glow";
            verse_layout?: components["schemas"]["MusicVerseLayout"];
            /** @enum {string} */
            hit_style?: "plain" | "metal" | "glow";
            /** @description Replaces the theme's HUD texts for this piece alone. */
            hud?: components["schemas"]["MusicThemeHud"];
        };
        MusicScriptLine: {
            /** @description The verse number among the map's words; with it the text and timings come from the map. */
            line?: number;
            text?: string;
            start?: number;
            end?: number;
            /** @description A word of the verse. */
            keyword?: string;
        };
        MusicScriptHit: {
            word: string;
            /** @description Second of the song. */
            at: number;
            length: number;
        };
        MusicStage: {
            background?: string;
            characters?: components["schemas"]["MusicStageCharacter"][];
        };
        MusicStageCharacter: {
            character: string;
            pose?: string;
            expression?: string;
            action?: string;
            /** @description Percentage of the frame width where the anchor goes. */
            x: number;
            /** @description Percentage of the height, counted from the top. */
            y: number;
            /** @description Character height as a percentage of the frame height. */
            size: number;
        };
        SongMap: {
            version: number;
            audio_key?: string;
            duration: number;
            bpm: number;
            beats: number[];
            beat_base: number;
            /** @description Whether it was found where the beat falls; if not, the grid starts at 0. */
            grid_anchored: boolean;
            sections: {
                tag: string;
                start: number;
                end: number;
            }[];
            words: {
                text: string;
                start: number;
                end: number;
                line: number;
                /** @description The word took its time from a word Whisper heard; `false` for one whose time was made up between its neighbours or spread over its section. */
                heard: boolean;
                /** @description How sure Whisper was of the word it heard (the geometric mean of the probabilities of its tokens); `0` when the word was not heard or its timing gives none. */
                confidence: number;
                /**
                 * @description Present when the start of the word was moved onto something: `attack` (an attack of the separated voice within 120 ms, never closer than 40 ms to a neighbour) or `beat` (a beat within 60 ms, for a heard word with no attack near). Absent for a word left where it was heard or that was not heard.
                 * @enum {string}
                 */
                snapped?: "attack" | "beat";
            }[];
            /** @description The word timings were distributed across the sections instead of being heard. */
            words_estimated?: boolean;
            /**
             * @description Where the times of the words come from: `estimated` (the lines were spread over their sections), `heard` (Whisper on the mix), `heard-voice` (Whisper on the separated voice) or `edited` (a word was moved by hand). Absent for a map with no words. `words_estimated` stays `true` only for `estimated`.
             * @enum {string}
             */
            words_source?: "estimated" | "heard" | "heard-voice" | "edited";
            /** @description How many attacks of the separated voice (where a syllable starts) were found when the words were placed: 0 when the voice was not separated (the mix was heard) or the map is older than the attacks. */
            attacks: number;
            loudness_hop: number;
            loudness: number[];
        };
        MusicProposeRequest: {
            /**
             * @description `all` writes the design and then the script, from the same prompt and model, in the background (`202`).
             * @enum {string}
             */
            what: "design" | "script" | "all";
            /** @description The id of a saved provider (`GET /api/providers`) that writes this proposal instead of the `motion_graphics` routing, for this call only (the routing is not written); `model` then names a model of that provider. A remote one needs consent (`400 consent_required`, until `POST /api/providers/{id}/acknowledge`); an unknown one is `400` naming it. An asked-for provider that cannot be used is refused, never replaced by the fixed rule; one that is reachable at the start but fails while writing falls back with a `fallback_reason`. */
            provider?: string;
            /** @description The person's direction for the video, free text: the assistant reads it for the design and for the script. It replaces the one kept with the piece; without it the kept one (if any) is used. `422` above 2000 characters. */
            prompt?: string;
            /** @description The id of a `ready` reference to follow the rhythm of: it replaces the one kept with the piece; an empty text clears it; absent keeps the piece's. `422` unless it exists and is ready (nothing changes). */
            reference?: string;
            /** @description An installed model of the assistant (`GET /api/assist/models`); `422` naming it when a local Ollama does not have it. Without it the routing decides. */
            model?: string;
            /** @description Answer `202` and work in the background; `what: all` always does. Follow it in `proposal` of `GET /api/music-motion/pieces/{id}`. */
            async?: boolean;
            /**
             * @description `auto` (the default): the script writer is offered a menu of the HyperFrames blocks and components that can be drawn now and may add up to two layers of them; the items that do not pass the checks are dropped and named in `notes`. `off`: no menu and no block layers. `422` for another value.
             * @enum {string}
             */
            blocks?: "auto" | "off";
        };
        MusicProposeAnswer: {
            /** @enum {string} */
            what: "design" | "script";
            /** @enum {string} */
            source: "assistant" | "fallback";
            /** @description Why the fixed rule wrote it (present only when `source` is `fallback`): there is no assistant, a run holds the memory, the assistant failed, its last answer was refused, or the wait timed out. It says that the fixed rule does not read the prompt when one was sent. */
            fallback_reason?: string;
            /** @description For `what: script` with `source: fallback`: the pieces whose part the fixed rule chose. */
            fallback_pieces?: string[];
            /** @description The model that wrote it, or the one asked for when it failed. */
            model?: string;
            /** @description As in the proposal in the background: what the program changed in the assistant's design (the accent's lightness, for its contrast); absent for nothing. */
            design_note?: string;
            /** @description The provider asked for on the request; absent when the routing's own wrote. */
            provider?: string;
            design?: components["schemas"]["MusicDesignStored"];
            script?: components["schemas"]["MusicScript"];
            replacements?: {
                piece: string;
                from: string;
                to: string;
            }[];
            /** @description What the proposal did not use of what it was given: a reference with no rhythm sheet (analysed before shots existed: run its breakdown) or one that is no longer in the library. */
            notes?: string[];
        };
        /** @description A track of the library with the versions of it that match the filters (`GET /api/library/songs?group=track`). */
        LibraryTrack: {
            project: string;
            track_id: string;
            /** @description The title of the first version in the list. */
            title: string;
            versions: components["schemas"]["LibrarySong"][];
        };
        MusicPieceCounts: {
            draft: number;
            queued: number;
            running: number;
            done: number;
            failed: number;
            /** @description The sum of the five. */
            total: number;
        };
        MusicRenderAnswer: {
            run_id: string;
            estimate: components["schemas"]["MusicEstimate"];
        };
        DurationRange: {
            min: number;
            max: number;
            default: number;
        };
        VideoOption: {
            id: string;
            name: string;
            description: string;
            /** @enum {string} */
            engine: "wan" | "animatediff" | "minimax-h3" | "ltx-2.3" | "blender";
            available: boolean;
            /** @description What is missing or why it does not fit, when it is not available. */
            reason?: string;
            /** @description Not available because a model of the catalog is not installed (not because the machine is too small): it can be added. */
            model_missing?: boolean;
            /** @description How to add the missing model; present with `model_missing`. */
            hint?: string;
            clip_seconds: number;
            duration: components["schemas"]["DurationRange"];
            /** @description Whether the engine can write the sound. */
            audio: boolean;
            /** @description Seconds of a generation at the best quality, 16:9 and with no start image. */
            estimate?: number;
            default: boolean;
            inputs?: components["schemas"]["GenerationInputs"];
        };
        /** @description What the option accepts besides the text, with its limits. What is absent is not accepted. The reference limits are those measured for the memory of the card the server would use. */
        GenerationInputs: {
            /** @description Accepts the start image (`image`). */
            start_image: boolean;
            /** @description Accepts an end image (`end_image`): MiniMax H3 with its first-and-last-frame package, and LTX 2.3. */
            end_image: boolean;
            reference_images?: components["schemas"]["InputLimit"];
            reference_videos?: components["schemas"]["InputLimit"];
            reference_audios?: components["schemas"]["InputLimit"];
            /** @description Accepts the description of a 3D scene (`blender.description`) and nothing else: the option `blender`. */
            scene?: boolean;
        };
        InputLimit: {
            /** @description Minimum (reference images require at least one). */
            min?: number;
            max: number;
            /** @description Maximum duration of each video or audio. */
            max_seconds?: number;
        };
        ImageModel: {
            id: string;
            name: string;
            description: string;
            /**
             * @description `img2img` starts from the image with a strength; `instruction` is an editing model that changes the image according to the text.
             * @enum {string}
             */
            kind: "img2img" | "instruction";
            available: boolean;
            reason?: string;
            /** @description Not available because its model is not installed: it can be added. */
            model_missing?: boolean;
            /** @description How to add the missing model; present with `model_missing`. */
            hint?: string;
            /** @description Whether it accepts `strength`. */
            strength: boolean;
            /** @description Whether it accepts `negative_prompt`. */
            negative_prompt: boolean;
            max_variants: number;
            /** @description The model can draw a picture from a text alone, with no picture to start from (the reference pictures of a videoclip's cast, `POST .../chop/cast/{name}/reference` with `model`). True for every model today, the editing ones included (measured with Ideogram 4.6, FLUX.1 Kontext and Qwen-Image-Edit); a list should offer only those that have it. */
            text_to_image: boolean;
            default: boolean;
            /** @description The model is not used for anything labelled `adult` (Krea 2 and its fine-tunes, Ideogram 4.6): its licence or usage policy forbids it. Present and true only for those; the same flag is in the catalog entry. */
            no_adult?: boolean;
            /** @description `ideogram4` for Ideogram 4.6 (own model set, `bin/sd-ideogram`, non-commercial licence); absent for the others. `id` is the id of the entry in `GET /api/assets/catalog`; `available` and `default` already take into account that the program is built and that the licence is accepted: a model whose licence was not accepted is `available: false` with the licence to accept in `reason`, and the next model takes its place (Krea 2 and FLUX.1 Kontext too; a picture or video labelled `adult` is never made with Krea 2 or Ideogram). */
            family?: string;
        };
        /** @description The same list whatever the project: it does not leave out the models that are not used for adults, it marks them with `no_adult` in `image_models` (and in the catalog entry); a request labelled `adult` that names one is refused or goes to another model. */
        GenerationOptions: {
            video: components["schemas"]["VideoOption"][];
            image_models: components["schemas"]["ImageModel"][];
            aspect_ratios: string[];
            qualities: string[];
        };
        /** @description `prompt` is required; without `model` the default from `GET /api/generation/options` is used; without `variants`, 1. */
        ImageEditRequest: {
            /** @description Identifier from `image_models`. */
            model?: string;
            prompt?: string;
            /** @description Only `img2img` models take it. */
            negative_prompt?: string;
            /** @description How far it departs from the image, greater than 0 and at most 1; only `img2img` models take it. */
            strength?: number;
            /** @description From 1 to the model's `max_variants`. */
            variants?: number;
            /** @description The label the client puts on the retouch. */
            adult?: boolean;
            /** @description The name of the dashboard making the request, its own (for example `video-studio`): 1 to 32 lowercase letters, digits or hyphens. Without it, `unknown` applies; if it does not match the pattern, `422` and nothing is created. It is saved in the project's `scenes.yaml` and in the run, and is used to group in the statistics and the metrics. */
            client?: string;
        };
        ImageEditResult: {
            /** @description From 1. */
            variant: number;
            /** Format: int64 */
            seed: number;
            /** @description Address of the image. */
            image: string;
        };
        ImageEdit: {
            id: string;
            /** @description The dashboard that requested it (`unknown` if it named none or if it predates this field). */
            client: string;
            /** @enum {string} */
            state: "queued" | "running" | "done" | "failed";
            progress: number;
            request: components["schemas"]["ImageEditRequest"];
            run_id: string;
            /** Format: date-time */
            created_at: string;
            /**
             * Format: int64
             * @description What its files take up on disk.
             */
            size_bytes: number;
            results?: components["schemas"]["ImageEditResult"][];
            error?: string;
        };
        VideoEditSetting: {
            name: string;
            /** @enum {string} */
            kind: "choice" | "number" | "integer" | "boolean" | "string" | "color";
            /** @description The accepted values when `kind` is `choice`. */
            values?: unknown[];
            min?: number;
            max?: number;
            /** @description The value used if it is not sent. */
            default?: unknown;
            /** @description It must be sent and cannot be blank. */
            required?: boolean;
            description?: string;
        };
        VideoEditTool: {
            /** @enum {string} */
            id: "scale" | "interpolate" | "reframe" | "remove-background" | "depth" | "extend" | "motion-control";
            name: string;
            description: string;
            available: boolean;
            /** @description Why it is not available (only with `available: false`): a file, a binary, the vision service or card memory is missing. */
            reason?: string;
            /** @description Whether it needs a reference image. */
            needs_image: boolean;
            /** @description Whether it can take a motion from the library instead of a video (`motion-control`). */
            accepts_motion?: boolean;
            /** @description Limits the client should show (for example «human silhouettes only», «33 frames», «quality drops with each extension»). */
            notes?: string[];
            settings: components["schemas"]["VideoEditSetting"][];
        };
        VideoEditOptions: {
            tools: components["schemas"]["VideoEditTool"][];
        };
        /** @description `settings` carries the tool's settings, with the names from `GET /api/video-edits/options`: `scale` {factor: 2|4, engine: fast|quality}; `interpolate` {fps: 24|30|60}; `reframe` {aspect_ratio: 16:9|9:16|1:1|4:5, mode: crop|pad, color}; `remove-background` {background (color, default #00ff00), alpha}; `depth` with no settings; `extend` {seconds: 2 to 10, prompt (required), engine: minimax-h3|ltx}; `motion-control` {prompt, strength: 0.2 to 1 (default 0.6), guidance: 1 to 10 (default 4; lower burns the highlights less but follows the prompt less), start (seconds, default 0, only with `motion`)}. */
        VideoEditRequest: {
            /** @enum {string} */
            tool: "scale" | "interpolate" | "reframe" | "remove-background" | "depth" | "extend" | "motion-control";
            settings?: {
                [key: string]: unknown;
            };
            /** @description `motion-control` only: the identifier of a `ready` motion from the library, instead of the `video` part. */
            motion?: string;
            /** @description The name of the dashboard making the request, as in `POST /api/generations`. Without it, `unknown` applies; if it does not match the pattern, `422` and nothing is created. */
            client?: string;
        };
        VideoEditResult: {
            /** @description The video's address (a read-only artifact). */
            video: string;
            /**
             * @description MP4 (H.264, yuv420p), or WebM with alpha in `remove-background` with `alpha`.
             * @enum {string}
             */
            format: "mp4" | "webm";
            /** @description The original's sound is kept in `scale`, `reframe` and `remove-background`; not in the other tools. */
            has_audio: boolean;
            width?: number;
            height?: number;
            fps?: number;
            /** @description Seconds. */
            duration?: number;
            /** @description What it was made with, when there are alternatives (`fast`/`quality`, the interpolation network or the fallback filter). */
            engine?: string;
            /** @description Run warnings, for example that the fallback filter was used or that nobody was found. */
            notes?: string[];
            /** @description `extend` only: how many times the video has been extended since its original. */
            extended_times?: number;
        };
        VideoEdit: {
            id: string;
            /** @description The dashboard that requested it (`unknown` if it named none). */
            client: string;
            tool: string;
            /** @enum {string} */
            state: "queued" | "running" | "done" | "failed" | "cancelled";
            progress: number;
            request: components["schemas"]["VideoEditRequest"];
            run_id: string;
            /** Format: date-time */
            created_at: string;
            /**
             * Format: int64
             * @description What its files take up on disk.
             */
            size_bytes: number;
            result?: components["schemas"]["VideoEditResult"];
            error?: string;
        };
        /** @description All fields are optional; the `video` or `source` part is required. */
        MotionRequest: {
            title?: string;
            tags?: string[];
            /** @description The address of a video the server can already read, instead of the `video` part. */
            source?: string;
        };
        Motion: {
            id: string;
            title: string;
            tags: string[];
            /** @description Seconds, at most 30. */
            duration: number;
            people: number;
            /** @enum {string} */
            state: "processing" | "ready" | "failed";
            /** @description Address of the preview (`GET /api/motions/{id}/preview`). */
            preview: string;
            /** @description The YouTube address the video was taken from; absent when it was uploaded as a file. The video itself is never kept. */
            source?: string;
            error?: string;
        };
        PhaseDuration: {
            /** @enum {string} */
            phase: "render" | "animate";
            model: string;
            resolution: string;
            gpu: string;
            steps?: number;
            frames?: number;
            /** @description Executions that meet all of the above. */
            executions: number;
            /** @description How many are needed to trust the history. */
            min_executions: number;
            enough: boolean;
            /** @description Only with enough history. */
            median_seconds?: number;
            /** @description Only with enough history. */
            p95_seconds?: number;
            /** @description How many days back the history counts. */
            period_days: number;
        };
        EstimateRequest: {
            /** @description The scenes.yaml to estimate (a draft or a project's). */
            yaml: string;
            /** @description A server project whose cache is read: what it will reuse adds nothing. */
            project?: string;
            /** @description Index of the card; without it, the one the server would choose. */
            gpu?: string;
        };
        Estimate: {
            seconds: number;
            /**
             * @description Where the figure for the image and animation phases comes from.
             * @enum {string}
             */
            source: "history" | "table" | "mixed";
            /** @description The executions of the history figure that has the fewest; only if there is a history part. */
            executions?: number;
            /** @description Parts whose time comes from this machine's history: each image or animation phase and, as one more, the rest (narration, clip and join) when there is history for both. */
            history_phases: number;
            /** @description Parts whose time comes from the table. */
            table_phases: number;
            /** @description Phases the cache will reuse that add nothing. */
            cached_phases: number;
            /** @description The card the calculation was made with. */
            gpu?: string;
        };
        ProjectVersion: {
            /** @description The number of the version inside its project, from 1. */
            version: number;
            /** Format: date-time */
            created_at: string;
            /** @enum {string} */
            reason: "save" | "patch" | "fix" | "run" | "extend" | "restore" | "import";
            bytes: number;
        };
        ProjectVersionText: components["schemas"]["ProjectVersion"] & {
            /** @description The text of the definition as it was. */
            yaml: string;
        };
        ProjectSummary: {
            id: string;
            name: string;
            /**
             * @description Empty when the project cannot be read (`invalid`); in that case `name` is also empty and `scene_count` is 0.
             * @enum {string}
             */
            mode: "video" | "images" | "music" | "models3d" | "";
            /** @description Scenes of the project; 0 for a music one and for one that cannot be read. */
            scene_count: number;
            /** @description Number of tracks of a music project. */
            track_count?: number;
            /** @description Project label: `true` for over-18s, `false` reviewed and suitable for everyone; absent, not reviewed. */
            adult?: boolean;
            invalid?: boolean;
            error?: string;
            /** @description Who made the project: its `client:` (a client name), `embedded` (a normal project without it) or `unknown` (a generation API one without it). */
            client: string;
            /**
             * @description Only on a generation API project (with `managed=include`) or an animation of the music mode (`music_motion`, with `managed=all`).
             * @enum {string}
             */
            kind?: "generation" | "image_edit" | "video_edit" | "model_generation" | "music_motion";
            /** @description The song the project was made from (`POST /api/projects/{id}/songs/{track}/{variant}/chop/project` writes it as `song_source:` in its `scenes.yaml`); absent for any other project, and for a videoclip made before the server kept it. */
            song?: {
                /** @description The music project. */
                project: string;
                track: string;
                variant: number;
            };
            /**
             * Format: int64
             * @description What the project's cache (`cache/` and `tmp/`) takes on disk, as measured when a run ended, a storage was cleaned or the cache was cleaned; absent before the first measure. `veritmo cache clean` and `POST /api/cache/clean` give it back.
             */
            cache_bytes?: number;
        };
        /** @description A run from the history. */
        Run: {
            id: string;
            project: string;
            /** @enum {string} */
            state: "queued" | "running" | "succeeded" | "failed" | "cancelled" | "interrupted";
            /** @description `false` when the run's project or its files no longer exist: the run stays in the history and the statistics, but there is no result to link to. */
            result_available: boolean;
            /** @description The server that made the run, for a history that several share (empty if not recorded). */
            server?: string;
            /** @description Card or cards requested (empty: the one the server chooses). */
            gpu: string;
            keep_tmp: boolean;
            force: boolean;
            /** @description The run of a preview (see `preview` of the launch): one scene with its clip at half size. */
            preview?: boolean;
            /**
             * Format: int64
             * @description The seed a preview used; the scene's `seed` set to it makes the full render the same piece.
             */
            preview_seed?: number;
            /**
             * @description The memory mode the run used: `low` when part of the models stayed in the RAM (the card was short for the engine by the table's measured figures, or the run asked for it), `normal` when not. Empty for runs from before it was recorded.
             * @enum {string}
             */
            memory?: "normal" | "low";
            /** @description Scene the run was limited to. */
            only?: string;
            vram_warn_mb: number;
            /** @description Lookahead scenes requested (only appears if greater than 0). */
            overlap?: number;
            /** @description Output mode requested for this run; empty: the project's. `animation` for the runs of a music-motion piece (project `api-mm-`), whose project is not listed. */
            mode?: string;
            /** @description The dashboard that requested the run through the generation API (copied from its project's `scenes.yaml`); empty in normal projects and in anything predating the field. */
            client?: string;
            /** Format: date-time */
            created_at: string;
            /** Format: date-time */
            started_at?: string;
            /** Format: date-time */
            finished_at?: string;
            artifact?: string;
            error?: string;
        };
        Download: {
            id: string;
            /** @enum {string} */
            state: "queued" | "running" | "succeeded" | "failed" | "cancelled";
            kind: string;
            name: string;
            files: string[];
            source: string;
            bytes: number;
            total?: number;
            error?: string;
            /** Format: date-time */
            created_at: string;
            /** Format: date-time */
            finished_at?: string;
        };
        /** @description Lifecycle of a music generator's local service (the field is called `container` for compatibility). */
        ContainerState: {
            /** @enum {string} */
            state: "stopped" | "starting" | "running";
            /** @description Card it runs on. */
            gpu?: number;
            /** @description Port on 127.0.0.1 where the service is published. */
            port?: number;
            /** @description When it started (RFC 3339). */
            since?: string;
            /** @description RAM it uses (only with ?stats=1). */
            memory_mb?: number;
            /** @description Why the last start failed. */
            error?: string;
        };
        BinaryStatus: {
            name: string;
            /** @description Without it some mode cannot run (optional ones, like the music engine, do not require it). */
            required: boolean;
            present: boolean;
            path?: string;
            version?: string;
            /** @description How to install it, if missing (or why it is no good: Blender too old). */
            fix?: string;
            /** @description Devices it renders on, if it has several (Blender: those of Cycles, e.g. "OPTIX NVIDIA GeForce RTX 4070"). */
            devices?: string[];
        };
        AssetEntry: {
            name: string;
            /**
             * Format: int64
             * @description Bytes (the sum of its files, for an adapter folder).
             */
            size: number;
            /** @description Where the file came from when Veritmo recorded it: `comfyui` for a model downloaded from the address a ComfyUI workflow named. Omitted for any other file. */
            origin?: string;
            /** @description The licence a model with an `origin` is published under, as read when it was downloaded. */
            licence?: string;
            licence_url?: string;
            /** @description The speakers of a Piper voice that has several (omitted on the usual single-speaker one). */
            speakers?: {
                id: number;
                name: string;
            }[];
        };
        GpuStatus: {
            index: number;
            name: string;
            free_vram_mb: number;
            /** @description The card's memory. */
            total_vram_mb?: number;
            /** @description What an Ollama process holds on this GPU. */
            ollama_mb?: number;
            /** @description How many times slower than the reference machine (an RTX 5060 Ti) it has been in its runs; below 1 it is faster. Appears when there are enough samples. */
            speed_factor?: number;
            speed_samples?: number;
            /** @description Little free memory is left for a render. */
            low_vram?: boolean;
            warnings?: string[];
        };
        /** @description Only if the server has a models folder (`--models-dir`, `MODELS_DIR` or `~/.config/veritmo/models-dir`). The repository's `models/` is a link to it, so models are installed and read there. If the disk is not mounted `available` is false and nothing is installed (nothing is written to the local disk); it is not the same as having no models. */
        ModelsDirectory: {
            /** @description Absolute path of the models folder, as the server sees it. */
            dir: string;
            /** @description The folder exists and is writable. */
            available: boolean;
            /** @description The repository's `models/` leads to this folder. If false and `available` is true, `veritmo models migrate` needs to be run. */
            linked: boolean;
            /** @description Why it is not available, or what is missing. */
            reason?: string;
            disk?: components["schemas"]["DiskReport"];
        };
        DiskReport: {
            /** Format: int64 */
            free_bytes: number;
            /** Format: int64 */
            total_bytes: number;
            /** Format: int64 */
            warn_below_bytes: number;
            low: boolean;
        };
        /** @description Whether an optional music engine (HeartMuLa, DiffRhythm2) can be used now and, if not, why. */
        EngineAvailability: {
            available: boolean;
            /** @enum {string} */
            mode?: "local" | "external";
            reason?: string;
            detail?: string;
            missing?: string[];
            version?: string;
            container?: components["schemas"]["ContainerState"];
            /** @description Only for HeartMuLa and DiffRhythm2: for each way of running the generator on this machine (`dotnet`, `docker`), whether it has everything it needs and what it lacks. It is what the page reads to choose the backend and to offer the download of what is missing. */
            backends?: {
                [key: string]: components["schemas"]["BackendStatus"];
            };
        };
        /** @description One way of running a music generator on this machine (`dotnet` or `docker`) and what it lacks. */
        BackendStatus: {
            /** @description Nothing is missing. The generator may still be stopped: that is the `container` state. */
            available: boolean;
            /** @description What is lacking, in the order a person fixes it: `service` (the .NET service, or dotnet) and `weights` for dotnet; `docker`, `image`, `weights` and `gpu_runtime` for docker. */
            missing?: ("service" | "weights" | "docker" | "image" | "gpu_runtime")[];
            /** @description The first thing missing as the usual reason code (`no_service`, `no_weights`, `no_docker`, `no_image`, `no_gpu_runtime`). */
            reason?: string;
            detail?: string;
            /**
             * Format: int64
             * @description The disk the missing parts take (approximate, measured on this project's images and weights); absent when nothing is missing or the size is not known.
             */
            need_bytes?: number;
        };
        /** @description One thing an install fetches or builds. `state` and `error` are only in a job. */
        MusicInstallPart: {
            /** @enum {string} */
            part: "service" | "image" | "weights";
            /** Format: int64 */
            need_bytes?: number;
            /** @description The licences the person accepts by confirming (the weights). */
            licenses?: string[];
            /**
             * @description `skipped`: it was there when its turn came. `cancelled`: it was running when the install was cancelled (the parts after it stay `pending`).
             * @enum {string}
             */
            state?: "pending" | "running" | "done" | "skipped" | "failed" | "cancelled";
            error?: string;
        };
        /** @description What an install would do, without doing it. */
        MusicInstallPlan: {
            engine: string;
            /** @enum {string} */
            backend: "dotnet" | "docker";
            /** @description Only what is missing, in the order it runs; empty when nothing is. */
            parts: components["schemas"]["MusicInstallPart"][];
            /** Format: int64 */
            total_bytes: number;
            /** @description The disk each place needs (the parts that go to the same file system are added up) against what it has free. */
            disk: {
                path: string;
                parts: string[];
                /** Format: int64 */
                need_bytes: number;
                /** Format: int64 */
                free_bytes: number;
                sufficient: boolean;
            }[];
            /** @description What confirming accepts. */
            licenses?: string[];
            /** @description `false` when there is nothing to install. */
            confirm_required: boolean;
        };
        /** @description An install that was confirmed. */
        MusicInstall: {
            id: string;
            engine: string;
            /** @enum {string} */
            backend: "dotnet" | "docker";
            /** @enum {string} */
            state: "running" | "done" | "failed" | "cancelled";
            parts: components["schemas"]["MusicInstallPart"][];
            /** @description Which part failed and why. */
            error?: string;
            /** Format: date-time */
            created_at: string;
            /** Format: date-time */
            finished_at?: string;
        };
        EnvironmentReport: {
            /** @enum {string} */
            edition: "private" | "public";
            /** @enum {string} */
            content_mode: "censored" | "strict" | "all";
            /** @description One-line things the person should know about this server as it is set up: today, that Ideogram 4.6 is installed and the server answers to other hosts (`--allowed-host`), which its licence does not allow without a written agreement (programmatic access for other people). Absent when there is none. Show them as they come. */
            notices?: string[];
            models_dir?: components["schemas"]["ModelsDirectory"];
            binaries: components["schemas"]["BinaryStatus"][];
            /** @description The image models. */
            models: components["schemas"]["AssetEntry"][];
            /** @description The files used only by the retouch models. */
            retouch: components["schemas"]["AssetEntry"][];
            voices: components["schemas"]["AssetEntry"][];
            loras: components["schemas"]["AssetEntry"][];
            music: components["schemas"]["AssetEntry"][];
            music_adapters: components["schemas"]["AssetEntry"][];
            /** @description The Whisper models. */
            transcription: components["schemas"]["AssetEntry"][];
            /** @description The weights of the voice separator (demucs.cpp) of `models/demucs/`; empty when it is not installed. */
            separation: components["schemas"]["AssetEntry"][];
            /** @description Whether this server runs in a folder installed by `veritmo setup` and how to open the page that manages that install (add features, remove what was installed, uninstall). `command` is always there, for a server used from another machine; `can_open` is true only when this request comes from the machine of the server (and not through a proxy), where `POST /api/install/manage` opens the page. */
            install: {
                /** @description The folder the server runs in holds the record of an install made by `veritmo setup`. */
                managed: boolean;
                /** @description That folder. Absent when it is not managed. */
                dir?: string;
                /** @description What to type to open the page of the install, for example `veritmo setup --dir '/home/me/Veritmo'`. */
                command: string;
                can_open: boolean;
                /** @description The install was made as the server only: it serves no dashboard and opens on its management page (`/setup/`). Absent when it is not. */
                server_only?: boolean;
            };
            /** @description Whether a spoken request can be transcribed here and, if not, why. */
            dictation: {
                available: boolean;
                reason?: string;
            };
            gpus: components["schemas"]["GpuStatus"][];
            gpu_error?: string;
            ollama: {
                host: string;
                /** @enum {string} */
                source: "setting" | "env" | "default";
                remote: boolean;
            };
            /** @description Whether there is a download key per service (never the value). */
            tokens: {
                huggingface: boolean;
                civitai: boolean;
            };
            /** @description Where the key in use comes from; the service does not appear if it has none. */
            token_sources: {
                /** @enum {string} */
                huggingface?: "env" | "file";
                /** @enum {string} */
                civitai?: "env" | "file";
            };
            disk?: components["schemas"]["DiskReport"];
            ram?: {
                /** Format: int64 */
                total_bytes: number;
                /** Format: int64 */
                available_bytes: number;
            };
            heartmula?: components["schemas"]["EngineAvailability"];
            diffrhythm2?: components["schemas"]["EngineAvailability"];
        };
        StatsGroup: {
            /** @description The project id, the GPU index or the type; empty in runs with no fixed GPU or of a project that no longer exists. */
            name: string;
            runs: number;
            seconds: number;
            success_rate?: number;
            /** @description GPU rows only. */
            peak_vram_pct?: number;
            mean_peak_vram_pct?: number;
            sampled_runs?: number;
        };
        StatsRunPoint: {
            id: string;
            project: string;
            /** @enum {string} */
            state: "queued" | "running" | "succeeded" | "failed" | "cancelled" | "interrupted";
            created_at: string;
            seconds: number;
            /**
             * @description Absent if the project no longer exists.
             * @enum {string}
             */
            mode?: "video" | "images" | "music" | "models3d";
            result_available: boolean;
        };
        StatsResult: {
            period: {
                /** Format: date-time */
                since: string;
                /** Format: date-time */
                until: string;
            };
            /** @description The filter they were computed with, if any. */
            project?: string;
            mode?: string;
            totals: {
                runs: number;
                by_state: {
                    [key: string]: number;
                };
                /** @description Successfully finished out of finished. */
                success_rate?: number;
                total_seconds: number;
                queue_wait_mean_seconds?: number;
            };
            duration: {
                /** @description The successful runs that have a duration. */
                runs: number;
                mean_seconds?: number;
                median_seconds?: number;
                p95_seconds?: number;
                total_seconds: number;
            };
            by_day: {
                date: string;
                succeeded: number;
                failed: number;
                other: number;
                seconds: number;
            }[];
            phases: {
                phase: string;
                executions: number;
                reused: number;
                total_seconds: number;
                mean_seconds?: number;
                p95_seconds?: number;
            }[];
            cache: {
                executed: number;
                reused: number;
                reuse_share?: number;
            };
            by_project: components["schemas"]["StatsGroup"][];
            by_gpu: components["schemas"]["StatsGroup"][];
            by_mode: components["schemas"]["StatsGroup"][];
            /** @description One group per requester of the runs: the name of each generation API dashboard, `unknown` (unnamed or predating the field) and `embedded` (the normal projects). */
            by_client: components["schemas"]["StatsGroup"][];
            run_durations: components["schemas"]["StatsRunPoint"][];
            slowest: components["schemas"]["StatsRunPoint"][];
        };
        ResourcePoint: {
            /**
             * Format: int64
             * @description Milliseconds since the start of the run.
             */
            t_ms: number;
            used_mb: number;
            /** @description GPU utilization; RAM does not carry it. */
            util_pct?: number;
        };
        RunResources: {
            /** Format: int64 */
            interval_ms: number;
            /** @description There were more samples than are returned. */
            truncated: boolean;
            gpus: {
                index: number;
                total_mb: number;
                samples: components["schemas"]["ResourcePoint"][];
            }[];
            ram: {
                total_mb: number;
                samples: components["schemas"]["ResourcePoint"][];
            };
            peaks: {
                vram: {
                    gpu: number;
                    mb: number;
                    pct: number;
                }[];
                ram: {
                    mb: number;
                    pct: number;
                } | null;
            };
        };
    };
    responses: {
        /** @description Created. */
        CreatedId: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": {
                    id?: string;
                };
            };
        };
        /** @description Malformed request (`invalid_request`). */
        BadRequest: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["Error"];
            };
        };
        /** @description The request body is over the limit of the endpoint (`invalid_request`). */
        PayloadTooLarge: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["Error"];
            };
        };
        /** @description The server refuses more work for now (`queue_full`, `too_many_attempts`). */
        TooManyRequests: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["Error"];
            };
        };
        /** @description The token is missing or invalid (`unauthorized`). */
        Unauthorized: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["Error"];
            };
        };
        /** @description Does not exist (`not_found`). */
        NotFound: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["Error"];
            };
        };
        /** @description Conflict with the current state (`conflict`). */
        Conflict: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["Error"];
            };
        };
        /** @description Fails validation (`validation_failed`). */
        Unprocessable: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["Error"];
            };
        };
    };
    parameters: {
        /** @description `include` also lists the generation API projects (`api-gen-`, `api-edit-`, `api-vid-`, `api-m3d-`) as ordinary projects, with their `client` and `kind`; `all` lists those and the animations of the music mode (`api-mm-`, `kind: music_motion`; `project_kind` in the clips) too. Without it neither is listed. `include` answers exactly what it always did and never lists an animation. Any other value is a 400 that names `include` and `all`. An animation has a project from its first render, so it is listed by the project-based listings from then on; `GET /api/clients` counts every animation. */
        ManagedInclude: "include" | "all";
        /** @description Comma-separated list of clients (client names, `embedded` or `unknown`): only the items of those clients appear. A name that is not valid is a 400. */
        ClientFilter: string;
        /** @description Project identifier. */
        ProjectId: string;
        /** @description Scene identifier. */
        SceneId: string;
        /** @description Run identifier. */
        RunId: string;
        /** @description Review identifier. */
        ReviewId: string;
        /** @description Finding identifier. */
        FindingId: string;
        /** @description Download identifier. */
        DownloadId: string;
        TokenService: "huggingface" | "civitai";
        /** @description Ticket from `POST /api/auth/ticket`, for clients that cannot send headers. */
        Ticket: string;
        /** @description A page of at most this many items (1 to 500). Without it, and without `offset`, `sort` and `q`, the list answers all its items as it always did. `offset` alone uses a limit of 100. The answer carries `X-Total-Count` and `Link`. */
        ListLimit: number;
        /** @description How many items to skip (0 or more). Beyond the end the answer is an empty list with the total. */
        ListOffset: number;
        /** @description The key of a song, `project/track/seed`, with its slashes sent as `%2F`. */
        LibrarySongKey: string;
        /** @description The id of a playlist. */
        LibraryPlaylistId: string;
        /** @description The field to sort by, with a `-` before it for descending order. Each list names the fields it accepts; any other is a 400 that names them. Without it the list keeps the order it has. */
        ListSort: string;
        /** @description A text searched, without regard to case, in the text fields the list names. It combines with the filters the list has. */
        ListQuery: string;
    };
    requestBodies: never;
    headers: {
        /** @description How many items match in all, whatever the page. Sent by a list asked with `limit`, `offset`, `sort` or `q`. */
        XTotalCount: number;
        /** @description The next and the previous page as `<url>; rel="next"` and `<url>; rel="prev"`, when there are such pages. Sent by a list asked with `limit` or `offset`. */
        Link: string;
    };
    pathItems: never;
}
export type $defs = Record<string, never>;
export type operations = Record<string, never>;
