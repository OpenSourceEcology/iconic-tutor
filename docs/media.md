# Reviewing photos with Iconic Tutor

Use [Photo evidence](../web/evidence.html) for individual files. The static page reads selected pictures in the browser. For visual search and AI review, run the local service on the workstation with access to the collection. It binds to 127.0.0.1. It serves cached previews to anyone using that computer. Keep it off shared workstations and public web servers. To give invited reviewers access from anywhere, use the [hosted workshop setup](#hosted-photo-search) instead.

## Find a source for a module

Open [Search the OSE Video Gallery](https://opensourceecology.github.io/iconic-tutor/evidence.html?about=ICHL-011#media) from the library menu or step 2 of a module kickoff. Try `SH4 roof`, `LifeTrac` or an ICHL number. The filters separate album links, public previews, workshop previews and related documents. The [Starter Kit catalog](https://starterkit.goodancestor.com/media.html) shares the same `web/data/media-sources.json` directory. Each record represents a distinct source URL. An album may have several URLs, require permission or change after indexing. Counts refer to previews with matching URLs. A link alone gives no assurance that anyone has archived the media.

Choose **Use in ICHL-030** on the roof result to open the roof insulation module with the source and a suggested task in its prompt. If the catalog has no suggested module, choose a relevant house module yourself. Check that the source applies to the build. Cite a frame or timestamp for each observation and leave the remaining questions open in step 4. Changing modules drops the selected source from the prompt. The handoff only proposes a source and never edits a draft.

For a worked example, open **Review previews** on the SH4 water meter result and compare photos 4, 5 and 11. Identify the removable meter. Keep unmeasured spacing open. The workshop offers **Search photos here** to signed-in reviewers with access to the corresponding collection. The catalog searches descriptions locally and loads no external album images.

## Preserve the source

Keep camera originals, exported album metadata and video files together. Leave source files unchanged. Record the build and source album. Keep thumbnails and downloaded previews in their own collection. Never count them as archival originals. Put a second verified copy in a separate archive with independent permissions. A publicly writable share can lose its contents.

The following example assumes a mounted share and an existing independent archive directory. Replace the example paths with real mounts. The copy tool accepts regular files, skips symbolic links and refuses to overwrite a different file. Check the output against the source inventory. Retain each manifest separately from the destination. If a copy fails, preserve any partial files separately before retrying.

```sh
uv venv --python 3.12
uv pip install -r requirements-media.txt
source .venv/bin/activate
python scripts/media_copy.py ~/exports/SH4 /Volumes/OSE/SH4 ~/SH4-primary.json
python scripts/media_copy.py /Volumes/OSE/SH4 /Volumes/Archive/SH4 ~/SH4-archive.json
diff ~/SH4-primary.json ~/SH4-archive.json
```

## Index and search

```sh
python scripts/media_index.py index /Volumes/OSE/SH4 --collection SH4
python scripts/media_index.py search "roof insulation boards" --limit 12
python scripts/media_index.py serve
```

On first use the service downloads OpenAI CLIP ViT-B/32 weights. Set HF_HUB_OFFLINE=1 for subsequent disconnected use. The local SQLite database in ~/ose-media/index stores 1280-pixel previews, image embeddings, file hashes and relative paths. Each file retains its source record even when the bytes occur in multiple albums. Search returns one match per SHA-256 value within the filter. For an optional same-stem JSON file the importer retains album, photo, sequence and kind. It indexes the first frame only for video. It does not transcribe video, search audio or identify faces.

Use a distinct collection name for each root. Re-run the index command to add files. Size and modification time determine which images are reread. Rebuild in a fresh directory with --store before the action if files are removed, access changes, old previews should disappear or timestamps are unreliable. Protect the database like the source files.

## Local vision review

Set STUDIO_LLM_BASE_URL to the local OpenAI-compatible vision service including /v1, and STUDIO_LLM_MODEL to its model identifier before starting the server. Use the existing service credential via STUDIO_LLM_API_KEY when needed. OSE_REASONING_EFFORT is optional for models that accept reasoning_effort. The UI displays the requested setting. A response cannot prove the reasoning level used.

Open [the local water module](http://127.0.0.1:8779/evidence.html?about=ICHL-011). Search by description and narrow by folder. Clear the description for file order. Select relevant frames and adjacent images. Review with local AI sends up to four previews per request to the local model. Missing or out-of-order responses stop the batch. Check the observations against the originals, especially sizes, label text and flow direction. Record missing views. Order in the interface follows filenames, so confirm the sequence separately.

Save the schemas for a frame-level evidence record. Save the draft for kickoff step 4 and the wiki text for review. The page keeps edits in memory only. A selection exported for editing contains paths and observations for preparing articles, emails and video shot lists. Check permissions and remove private material before sharing. The service does not send messages, publish or execute generated code.

The [meter example](../web/water.html) supplies a separately tested compiler and geometry. Run `uv run tests/water_review.py` to repeat its checks. The photo reviewer cannot infer unmeasured geometry or certify a construction design.

## Hosted photo search

Invited participants can search photos and run reviews at the workshop address, on the same Photo evidence page. `scripts/media_worker.py` holds the index and calls the vision model. It listens on loopback, opens the index read-only and answers only requests that carry a shared token. `scripts/workshop_media.py` runs inside the workshop. It checks the session and the participant's collections before asking the worker for anything. Browsers never see the worker, its token or the model address.

1. Create an `ose-media` system user, a virtual environment in `/opt/ose-media/venv` and a release at `/opt/ose-media/current`. Download the search model once with `HF_HOME=/var/lib/ose-media/models`.
2. Build the index on the server with `media_index.py --store /var/lib/ose-media/index index PATH --collection SH4`. Keep photos and the index outside `web/`.
3. In `/etc/ose-media/worker.env` set `OSE_MEDIA_TOKEN` (at least 32 characters), `STUDIO_LLM_BASE_URL`, `STUDIO_LLM_MODEL` and `OSE_REVIEW_TIMEOUT=80`. Install `deploy/systemd/ose-media.service`.
4. In `/etc/ose-tutor/workshop.env` set the same `OSE_MEDIA_TOKEN` and `OSE_MEDIA_URL=http://127.0.0.1:8779`. Restart the workshop.
5. Give each participant a collection. Add `--revoke` to remove it.

```sh
sudo -u ose-tutor python3 /opt/ose-tutor/current/scripts/coach_workshop.py --data /var/lib/ose-tutor media 'Reviewer name' SH4
```

A review covers up to four photos. Each participant can run 100 per day, and two run at a time. If the worker or model stops, the page says so and keeps the notes already written. The rest of the workshop carries on. To turn photo search off, remove the two `OSE_MEDIA` settings, restart the workshop and stop `ose-media.service`.

## Compare a build and leave a revision

Start with [wall framing](https://opensourceecology.github.io/iconic-tutor/kickoff.html?about=ICHL-015) or [LifeTrac](https://opensourceecology.github.io/iconic-tutor/studio.html?lesson=machines&machine=LifeTrac#machine-media). Open **Document or improve** beside a source. **Document** starts from a gap. **Improve** starts from a claim or an earlier contribution. Compare the source with the drawing, mark a detail, record a finding and leave a question. Wall drawings show two reference configurations. The photo may show a different build.

**Create contribution report** saves the revision on this browser and offers print, PDF and JSON handoff. When using your own photo, review any visible personal information before printing. JSON stores the reference, marker and notes. The image stays in the open page. Send it separately if permission allows. Open a shared JSON from the same module or machine to review it.

The app checks that the report is complete and the reference is available in the catalog. Functional checks, engineering reviews, independent replication and physical tests each require their own record. A person must check those claims. Local names are self-reported. **Request a change** keeps feedback beside the revision. **Reuse in this browser** shows the latest locally reviewed note and question in that lesson. A revision starts a new record with a link to the previous one and fresh validation fields. Imported decisions require a new local review. No action publishes to the wiki, changes the source model or trains a model.

The gallery directory and supplemental project sources are in `web/data/media-sources.json`. Build frames, timestamps and photo credits are in `web/data/build-evidence.json`. The extraction time is in seconds from the start of each wiki clip. To repeat the report and review checks run `node scripts/verify_report.mjs` against the Pages preview.
