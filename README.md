# Gym Track App v0.2.0

A mobile-friendly workout tracker built with HTML, CSS and JavaScript. The interface is in Catalan.

[Open Gym Track](https://pauguell.github.io/gym-track-app/) or open the bundled index.html in a modern browser. No installation or build is required.

## Using Gym Track

The Entrena screen shows the selected date, daily totals and sets grouped by exercise. Use the searchable picker in the form below the groups to filter active exercises by name and category. To add another set from within a group, use **+ Nova sèrie** below its sets. Both forms suggest editable values from the latest set up to and including the selected date.

**Edita** opens a form above the selected set. Save or cancel the open form before working on another set. Changing the date closes the open form and reloads the suggestions for the selected day.

Exercicis combines name search, a single category and an optional archive filter. Use **Gestiona** to create, rename or delete categories, or create one directly from the exercise form. Give any category an optional icon from the local library. The category name and icon are independent. Deleting a category asks for confirmation and moves its active and archived exercises to **Sense categoria**. It preserves the exercises and their workout records. Exercise edits appear above the selected row. Once an exercise has sets, its recording type is locked.

Entrena uses the same catalog immediately. It supports weight and repetitions, repetitions only, and duration in minutes and seconds. Archived exercises keep their historical sets, and **Historial** on a catalog entry opens those records by day, including their original names.

The **Historial** tab opens on today and keeps the selected day while you use the app. Its Monday-first monthly calendar marks dates with stored sets, and the day view groups those sets by exercise using their historical names. **Edita entrenament** and **Registra entrenament** open the selected date in Entrena. The calendar reflects saved changes when you return to Historial.

**Progrés** has separate 30-day, 90-day and all-history periods for general activity and individual exercises. The rolling periods include today and the preceding 29 or 89 local calendar days. All history covers the first recorded date through today or the latest dated record, whichever is later. The weekly average divides unique training days by the length of the period in weeks, including partial weeks. The activity chart starts weeks on Monday and combines weeks into at most 14 bars when needed.

Exercise progress opens on the most recent recorded exercise; the searchable picker includes active and archived exercises with records. The latest session and best set use the full history. The primary best set is maximum weight, repetitions or duration, depending on type. Ties in weight favour more repetitions, and remaining ties favour the latest date. The timeline plots only dates with values of the matching recording type. The optional **Més estadístiques** panel follows the exercise chart's period.

## Privacy and limitations

There is no backend, account system or cross-device synchronization. Workout entries stay in the current site's browser storage; they are not sent to GitHub. Browser storage is not a backup, and clearing site data removes the saved history. Data recorded in a local copy is not automatically transferred to the deployed site.

## Back up and restore your workouts

1. Open **Configuració** using the gear in the header and choose **Descarrega la còpia JSON**. Keep the downloaded `gym-track-backup-AAAA-MM-DD.json` file somewhere you control. The date shown in Settings records when the app started the download. Check your browser’s downloads to confirm it finished.
2. To restore, open **Restaura una còpia** in Settings and choose a Gym Track JSON backup. Review its date and totals. You can download your current data from the preview.
3. Check the confirmation box and choose **Restaura la còpia**. This replaces the whole local dataset. The app preserves and verifies the previous snapshot in the browser first. If verification fails or the data has changed since you opened Settings, the restore stops.
4. **Descarrega la còpia prèvia** offers the latest verified local recovery snapshot. A readable snapshot downloads as a regular backup you can restore through the same flow. If the previous store was corrupt, the download preserves the raw content for manual recovery. Keep external downloads for longer term retention.

The JSON contains the Gym Track format identifier, schema version, export date and the complete workout dataset. The app preserves the original `gymTrackSets` key. During a restore, it keeps any previous recovery copy until the replacement succeeds, so the browser needs room for the new recovery copy as well as the dataset. The app checks for changes before and after creating the recovery copy. LocalStorage can still race if two tabs write at precisely the same time.

## Updating from v0.1.0

When `gymTrackData` is absent, the app validates and migrates the complete v0.1.0 array from `gymTrackSets`. It keeps each set's ID, date, exercise, name and values. Any legacy exercise outside the default catalog is archived and remains available through its historical sets. The app preserves the original `gymTrackSets` JSON verbatim. Later loads use `gymTrackData`, including when the new set list is empty. The legacy key retains only the original records from before migration.

Migration reads records saved in the same browser profile and site. Keep a JSON backup after upgrading.

## Assets

See [asset credits and licenses](ASSET-LICENSES.md).
