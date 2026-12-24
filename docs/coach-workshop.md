# Run an OSE Tutor workshop

A participant needs a browser, a workshop address and a private invitation. The operator installs the software once. Each contributor gets their own projects and conversation. The two contribution tasks share a claim board. A draft submitted to the board is visible to other participants.

## Current pilot

The [hosted contributor tutor](https://ose-tutor.goodancestor.com/coach.html) and [reviewer desk](https://ose-tutor.goodancestor.com/review.html) run on the same invitation-only workshop. The public can read the lessons. Personal projects, submissions and decisions require a workshop session. Starter instructions for the people running the pilot are in the [builder and reviewer handoff](workshop-handoff.md).

## Try it on the operator's computer

From the repository root with Python 3.11+ and Node.js 22+ installed, run the commands below. Keep the invitation output private. The workshop directory holds its own SQLite database and should be backed up.

```sh
python3 scripts/setup_ichl.py
python3 scripts/coach_workshop.py --data ~/.local/share/iconic-tutor/workshop invite "First builder"
python3 scripts/coach_workshop.py --data ~/.local/share/iconic-tutor/workshop serve
```

Open [the local workshop](http://127.0.0.1:8770/coach.html), enter the invitation, and choose **Create project**. Select **Wall Framing** for the executable example. Other registered modules offer evidence intake and a walkthrough of their eleven schemas. The operator can issue more invitations while the workshop is running. Reuse a participant's invitation on their own device to resume their projects. Sign out under **AI usage and credits** when finished on a shared device.

**OSE AI** uses the operator's server-side `STUDIO_LLM_BASE_URL`, `STUDIO_LLM_MODEL` and optional `STUDIO_LLM_API_KEY` settings. Choose **Lesson guide** for the written procedure, or **OSE AI** to ask a question in your own words. A proposed project change requires confirmation. A frontier answer uses the configured provider at the displayed rates. [Prepaid test accounts and model setup](tutor-credits.md)

## Invite builders over the web

Use a dedicated HTTPS origin on the workshop operator's reverse proxy. Forward the whole origin to the loopback workshop listener, preserve the original Host header, and allow sufficient time for a model answer or a compile. Run the process under the host's service supervisor. For example, to serve a domain you control, replace the placeholder origin below.

```sh
python3 scripts/coach_workshop.py --data ~/.local/share/iconic-tutor/workshop serve --origin https://tutor.example.org
```

Distribute that origin's `/coach.html` link with an individual invitation for each participant. To link the official GitHub Pages walkthrough to the workshop, set the repository Actions variable `OSE_WORKSHOP_URL` to the full HTTPS coach URL and run the Pages workflow. A static walkthrough and reference files are available to anyone before joining.

The workshop checks project ownership on reads, edits, history, model conversations, artifact downloads and exports. The personal Studio listener has a different purpose and assumes a single local user. The workshop allows four simultaneous expensive operations. Each account has a daily UTC allowance of 40 included AI questions, 12 new projects and 500 saved requests. Frontier requests use the prepaid ledger. Review model capacity and observed session times before expanding a cohort. Account maintenance uses the workshop's `workshop.sqlite3` as `STUDIO_AUTHORING_DB`.

## Choosing a paid model supplier

For a first cohort, use one fixed-price model from a direct provider with a compatible chat endpoint and a usage receipt. Participants sign into OSE Tutor and see their balance. Only the operator needs the provider account. A gateway can add a choice of labs behind one key. Vercel AI Gateway publishes zero token markup and notes that payment processing fees may apply. [Vercel AI Gateway pricing](https://vercel.com/docs/ai-gateway/pricing)

OpenRouter Standard charges 5.5% when the operator purchases credits. TrustedRouter lists a 5.5% markup on prepaid text inference. Those fees go to the gateway. If OSE uses one of those plans, it should work out its landed cost and disclose that basis before setting a support markup. The coach currently meters a pinned model using operator-configured input, cached-input and output rates. Select a fixed route whose bill matches those rates. [OpenRouter pricing](https://openrouter.ai/pricing) · [TrustedRouter pricing](https://trustedrouter.com/pricing)

A 5% markup on model cost leaves about 4.76% of a fully spent contributor payment before fees. For example, a $5 balance buys about $4.76 of direct model usage and leaves $0.24 for OSE. At standard US domestic card pricing, Stripe takes about $0.45, leaving a loss of about $0.21 before hosting. On $25, the same calculation leaves about $0.17. These examples assume direct provider pricing, full use of the balance, and no other charges. A sponsored workshop balance can cover many small learner sessions with one payment. [Stripe card pricing](https://stripe.com/pricing?locale=en-US)

For a public paid launch, OSE still needs to operate the HTTPS service, choose participant sign-up and account recovery, activate merchant and provider accounts, and support refunds and disputes. The current checkout and acceptance tests use test payments. Review invoices and actual support costs from a pilot before promising that any percentage funds continued development.

## First session

Give two builders separate invitations. Have one build the OC16 wall, change to OC24, repair the drawing, and take a sourced fastening question to a wiki preview. Have the second builder resume a shared task using its handoff, and record the first step that needed help. Local checks verify the software flow. This exercise measures whether builders can do it independently. [Timed contribution exercise](wiki-contribution-pilot.md)

## Operating the Nimo pilot

The service runs as the dedicated `ose-tutor` Linux user. Its listener binds to loopback on port 8770. Cloudflare Tunnel forwards the workshop hostname to that listener. The existing wiki review service and CAD site have their own hostname and listener. The workshop has its own SQLite state in `/var/lib/ose-tutor/workshop.sqlite3`. The active application is the `/opt/ose-tutor/current` release. The units are in [deploy/systemd](../deploy/systemd).

The root-owned `/etc/ose-tutor/workshop.env` sets the public HTTPS origin and the included model endpoint and model ID. Nimo currently serves its model on loopback port 8002. To change the included model, update the model settings, restart `ose-tutor.service`, and ask a normal project question from the public URL. Check the answer mode and citations. A cloud endpoint can be configured there too. Use the separate frontier settings and prepaid rates for participant-metered requests. The pilot runs with live payments disabled.

Issue separate invitations for each person. The reviewer flag grants decision rights. Store the printed invitation privately and give it only to that person. A direct sign-in link can use `/review.html#invite=PRIVATE_CODE` or `/coach.html#invite=PRIVATE_CODE`.

```sh
sudo -u ose-tutor python3 /opt/ose-tutor/current/scripts/coach_workshop.py --data /var/lib/ose-tutor invite --reviewer 'Reviewer name'
sudo -u ose-tutor python3 /opt/ose-tutor/current/scripts/coach_workshop.py --data /var/lib/ose-tutor invite 'Builder name'
```

The `ose-tutor-backup.timer` unit makes daily verified, mode-0600 SQLite snapshots under `/var/backups/ose-tutor` and retains seven dated copies on the host. A snapshot includes accounts, sessions, credit records, evidence, generated files and private conversations. Treat it as private operator data. Run `sudo systemctl start ose-tutor-backup.service` for an additional same-day snapshot. The parts workshop has its own `ose-parts-pilot-backup.timer`, which keeps seven copies in `/var/backups/ose-parts-pilot`.

To move the pilot, install Python 3.11+ and Node 22+, stage the same Git release and run `python3 scripts/setup_ichl.py` to fetch its pinned CAD compiler. Install the service user and systemd units, recreate the private environment file and model connection, and restore a verified snapshot to a fresh destination database owned by `ose-tutor` with mode 0600. Test the restore in isolation. Before the hostname cutover, stop the old workshop for the final snapshot so late submissions are included, transfer the database through a private channel and point the existing hostname to the new origin. Check a returning project, a reviewer session, generation and model inference before reopening. The off-host backup destination and production capacity are operator choices for the next deployment.
