# What the models cost: walk against the real server

For the change `add-usage-costs` (veritmo request `dashboards-lab-usage-costs.md`; contract from veritmo `bed400b7`, 317 operations). The mock does all of this (`mock-api/usage.mjs`,
`MOCK_USAGE=local` for a machine that only used Ollama and `MOCK_USAGE=none` for no calls); only the real server counts real calls, so write down anything that differs.
Use `dashboard-full` against a server of that version, with Ollama and at least one provider with a key, and with the compression service once on and once off.

## Path

1. **Its own tab.** Settings › Assistant makes no `/api/usage` call in the network tab. The *Costs* tab (`/settings/costs`) loads the report on arrival, with nothing to press: one `group=model`, then four more
   (`provider`, `day`, `task`, `project`) with the same filters; leaving the tab and coming back asks again, a change of filter too.
2. **A local call.** Use the prompt assistant once with Ollama: the calls and tokens grow, the cost of the call is 0 (money format, never "No price").
3. **A priced remote call.** Do the same with a provider whose model is in the shipped table: its row has a cost, the cost tile adds only the remote calls, and the date of the table is
   beside *Prices*. Compare a call with the provider's own page. A model with an introductory price shows "introductory price until …, then …".
4. **A model with no price.** Call a remote model that is not in the table (or set its provider to one): its cost cell, the chart note and the cost tile say **No price**, never 0, and the
   "No price" box lists it. *Set its price* goes to the prices with its row ready.
5. **Editing a price.** Type the input and output price and *Save prices*: the request carries the whole list of yours, the table refreshes and the report is asked again; the model's
   old calls stay with no cost until **Recalculate the history** (read its warning, confirm, see how many changed). A cost a provider reported (OpenRouter) must not change.
6. **Refusals.** A price below 0 is refused before sending; try `10001` or a text and read the server's own 400 beside the form.
7. **Estimated tokens.** A provider that reports no usage: the tokens tile and the rows say *estimated*.
8. **Only local.** Filter by *This machine*: no cost tile, no cost column, no "No price", the note says every call was local.
9. **The compression service.** With it on and a long text sent to a model: the tile and the engine/result tables appear with the tokens and money saved, and the link to its own
   statistics opens in another tab. With it off (or `count: 0`) none of that is drawn.
10. **CSV.** *Download CSV* with a project and a task chosen: one row per call, the same filters; check the file is saved with the bearer on (the route takes no `?ticket=`).
11. **Forgetting.** The day starts empty. Pick a day, read the confirmation (it names the date), confirm: the count says how many; the report and the options of the selects reload.
    Cancel does nothing.
12. **A server that hides adult content** leaves out the calls of the projects it hides; nothing else is filtered in the dashboard.

## Questions for the walk

- Does `group=provider` answer `label` for every provider (the select and the table use it, and fall back to the id)?
- The names of the engines and the results of the compression: the dashboard knows `shrunk`, `not_shrunk`, `down`, `refused`, `too_large` and shows any other as the server wrote it.
- Does `without_price[].provider_id` always come (the "Set its price" row uses it to add the model under that provider)?
- Is a custom price for a model that also ships (same provider and model) shown once, as the person's own?
