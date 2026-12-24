-- Table privileges are the first gate before RLS. The hosted project's default privileges
-- would silently hand anon/authenticated ALL on new tables (see migration 20260919160004), so
-- assert the intended grant set directly rather than trusting the local stack's stricter
-- defaults. Any new table must be added here alongside its grants.
begin;
select plan(194);

-- anon: read-only reference data and settings, public columns of calls, nothing else
select ok(has_table_privilege('anon', 'public.committees', 'select'), 'anon reads committees');
select ok(not has_table_privilege('anon', 'public.committees', 'insert'), 'anon cannot insert committees');
select ok(has_table_privilege('anon', 'public.site_settings', 'select'), 'anon reads site_settings');
select ok(not has_table_privilege('anon', 'public.site_settings', 'update'), 'anon cannot update site_settings');
select ok(not has_table_privilege('anon', 'public.profiles', 'select'), 'anon cannot read profiles');
select ok(not has_table_privilege('anon', 'public.applications', 'select'), 'anon cannot read applications');
select ok(not has_table_privilege('anon', 'public.applications', 'insert'), 'anon cannot insert applications directly');
select ok(has_column_privilege('anon', 'public.calls', 'title', 'select'), 'anon reads calls.title');
select ok(not has_column_privilege('anon', 'public.calls', 'notify_email', 'select'), 'anon cannot read calls.notify_email');
select ok(not has_column_privilege('anon', 'public.calls', 'created_by', 'select'), 'anon cannot read calls.created_by');
select ok(has_table_privilege('anon', 'public.open_calls', 'select'), 'anon reads open_calls');

-- authenticated: no direct inserts into applications or profiles; column-limited profile update
select ok(not has_table_privilege('authenticated', 'public.applications', 'insert'), 'authenticated cannot insert applications directly');
select ok(not has_table_privilege('authenticated', 'public.profiles', 'insert'), 'authenticated cannot insert profiles');
select ok(not has_column_privilege('authenticated', 'public.profiles', 'membership_status', 'update'), 'authenticated cannot update membership_status');

-- live roster: the roster and its import log stay closed to anon; the token and the lookup
-- counters live in `app`, which no API role can read
select ok(not has_table_privilege('anon', 'public.roster_entries', 'select'), 'anon cannot read roster_entries');
select ok(not has_table_privilege('anon', 'public.roster_sync_runs', 'select'), 'anon cannot read roster_sync_runs');
select ok(not has_table_privilege('authenticated', 'public.roster_sync_runs', 'insert'), 'authenticated cannot write roster_sync_runs');
select ok(not has_table_privilege('authenticated', 'app.roster_sync_token', 'select'), 'authenticated cannot read the sync token hash');
select ok(not has_table_privilege('authenticated', 'app.roster_sheet_lines', 'select'), 'authenticated cannot read what the sheet said at the last import');
select ok(not has_function_privilege('anon', 'public.import_roster(jsonb, text)', 'execute'), 'anon cannot call import_roster');
select ok(not has_function_privilege('authenticated', 'public.admin_roster_cron_secret_ok(text)', 'execute'), 'only the secret key can check the cron secret');
select ok(not has_function_privilege('authenticated', 'public.admin_roster_sheet_source()', 'execute'), 'only the secret key can read which sheet is connected');

-- roster search, bulk updates, suggestions: EB RPCs are closed to anon, the log is read-only
select ok(not has_function_privilege('anon', 'public.search_roster(text, text, int, int)', 'execute'), 'anon cannot search the roster');
select ok(not has_function_privilege('anon', 'public.bulk_update_roster(uuid[], text, text, text)', 'execute'), 'anon cannot bulk update');
select ok(not has_table_privilege('authenticated', 'public.roster_bulk_updates', 'insert'), 'authenticated cannot write the bulk update log directly');
select ok(has_function_privilege('anon', 'public.check_membership(text, text, text, boolean)', 'execute'), 'anon can check a membership');

select ok(not has_function_privilege('anon', 'public.roster_upgrade_candidates()', 'execute'), 'anon cannot list upgrade candidates');
select ok(not has_function_privilege('authenticated', 'app.refresh_years_spent()', 'execute'), 'only the scheduler runs the years-spent rollover');

-- portal core: nothing for anon; clients write comments and read receipts through narrow
-- column grants, and the timeline / notification rows come from triggers only
select ok(not has_table_privilege('anon', 'public.tasks', 'select'), 'anon cannot read tasks');
select ok(not has_table_privilege('anon', 'public.posts', 'select'), 'anon cannot read posts');
select ok(not has_table_privilege('anon', 'public.notifications', 'select'), 'anon cannot read notifications');
select ok(not has_table_privilege('authenticated', 'public.notifications', 'insert'), 'authenticated cannot insert notifications');
select ok(not has_column_privilege('authenticated', 'public.notifications', 'payload', 'update'), 'authenticated cannot rewrite a notification');
select ok(has_table_privilege('authenticated', 'public.notifications', 'delete'), 'authenticated may clear notifications (their own, by policy)');
select ok(not has_column_privilege('authenticated', 'public.task_updates', 'kind', 'insert'), 'authenticated cannot choose a task update kind');
select ok(not has_table_privilege('authenticated', 'public.task_updates', 'update'), 'the task timeline is append-only');
select ok(not has_function_privilege('anon', 'public.profile_names(uuid[])', 'execute'), 'anon cannot resolve names');
select ok(not has_table_privilege('anon', 'public.task_files', 'select'), 'anon cannot read task files');
select ok(not has_table_privilege('authenticated', 'public.task_files', 'insert'), 'task files are linked by the function only');
select ok(not has_function_privilege('anon', 'public.attach_task_files(uuid, jsonb, text)', 'execute'), 'anon cannot attach task files');
-- campaigns: nothing for anon; a note's author is stamped by its trigger, and of a person's row in
-- a subtask only the line about them can be changed
select ok(not has_table_privilege('anon', 'public.campaigns', 'select'), 'anon cannot read campaigns');
select ok(has_table_privilege('authenticated', 'public.campaigns', 'insert'), 'authenticated may open campaigns (where the policy allows)');
select ok(not has_table_privilege('anon', 'public.campaign_notes', 'select'), 'anon cannot read campaign notes');
select ok(not has_column_privilege('authenticated', 'public.campaign_notes', 'author_id', 'insert'), 'authenticated cannot choose a campaign note''s author');
select ok(not has_table_privilege('authenticated', 'public.campaign_notes', 'update'), 'a campaign note is not rewritten');
select ok(not has_table_privilege('anon', 'public.campaign_posts', 'select'), 'anon cannot read a campaign''s online posts');
select ok(not has_column_privilege('authenticated', 'public.campaign_posts', 'author_id', 'update'), 'authenticated cannot change who added an online post');
select ok(not has_column_privilege('authenticated', 'public.task_assignees', 'profile_id', 'update'), 'authenticated changes only the line about a person in a subtask');

-- phase 5b: invites and positions are for signed-in officers; the public reads who holds the
-- public-facing positions and nothing else; the rebuild machinery is closed to every API role
select ok(not has_function_privilege('anon', 'public.committee_positions(uuid)', 'execute'), 'anon cannot list positions and invites');
select ok(not has_function_privilege('anon', 'public.invite_to_position(text, uuid)', 'execute'), 'anon cannot invite');
select ok(not has_function_privilege('anon', 'public.remove_position(uuid)', 'execute'), 'anon cannot remove a position');
select ok(has_function_privilege('anon', 'public.people_public()', 'execute'), 'anon reads who holds the public-facing positions');
select ok(not has_function_privilege('anon', 'public.directory()', 'execute'), 'anon cannot read the directory');
select ok(not has_table_privilege('authenticated', 'app.site_rebuild', 'select'), 'no API role reads the rebuild state');
select ok(not has_function_privilege('authenticated', 'app.fire_site_rebuild(boolean)', 'execute'), 'no API role fires a rebuild');
select ok(not has_function_privilege('authenticated', 'app.request_site_rebuild(text)', 'execute'), 'no API role requests a rebuild directly');
select ok(not has_function_privilege('anon', 'app.is_roster_officer_of(uuid)', 'execute'), 'anon cannot ask who shares a roster');
select ok(not has_table_privilege('anon', 'public.position_work_emails', 'select'), 'anon cannot read the work emails');
select ok(not has_column_privilege('authenticated', 'public.position_work_emails', 'position_id', 'update'), 'a work email cannot be moved to another position');

-- email digest: the queue and the run marker are for the secret key only
select ok(not has_function_privilege('authenticated', 'public.admin_digest_batch(int)', 'execute'), 'authenticated cannot read the digest queue');
select ok(not has_function_privilege('authenticated', 'public.admin_digest_mark(uuid[], int, text)', 'execute'), 'authenticated cannot mark a digest run');
select ok(not has_table_privilege('anon', 'public.digest_runs', 'select'), 'anon cannot read digest runs');

-- committee rosters: officers go through the RPC, and a note's author and committee are set by
-- the database, never by the client
select ok(not has_function_privilege('anon', 'public.committee_roster(uuid)', 'execute'), 'anon cannot read a committee roster');
select ok(not has_function_privilege('anon', 'public.assign_roster_member(uuid, uuid)', 'execute'), 'anon cannot assign members');
select ok(not has_table_privilege('anon', 'public.positions', 'insert'), 'anon cannot add position types');
select ok(not has_table_privilege('anon', 'public.member_notes', 'select'), 'anon cannot read officer notes');
select ok(not has_column_privilege('authenticated', 'public.member_notes', 'author_id', 'insert'), 'authenticated cannot choose a note''s author');
select ok(not has_column_privilege('authenticated', 'public.member_notes', 'committee_id', 'update'), 'a note cannot be moved to another committee');

-- gallery: visitors read the RPC only; editors write content columns, never paths or authorship
select ok(not has_table_privilege('anon', 'public.albums', 'select'), 'anon cannot read albums');
select ok(not has_table_privilege('anon', 'public.gallery_photos', 'select'), 'anon cannot read gallery_photos');
select ok(has_function_privilege('anon', 'public.gallery_public()', 'execute'), 'anon can read the public gallery');
select ok(not has_function_privilege('anon', 'public.set_photo_order(uuid, uuid[])', 'execute'), 'anon cannot order an album''s photos');
select ok(not has_column_privilege('authenticated', 'public.gallery_photos', 'sort_order', 'update'), 'photos are ordered by the function only');
select ok(not has_column_privilege('authenticated', 'public.gallery_photos', 'path', 'update'), 'a photo cannot be re-pathed');
select ok(not has_column_privilege('authenticated', 'public.gallery_photos', 'created_by', 'insert'), 'authenticated cannot choose a photo''s author');
select ok(has_column_privilege('authenticated', 'public.albums', 'archived_term_id', 'update'), 'an editor moves an album in or out of the archive');
select ok(not has_column_privilege('authenticated', 'public.albums', 'archived_at', 'update'), 'the archive stamp is the database''s');
select ok(not has_column_privilege('authenticated', 'public.albums', 'archived_term_id', 'insert'), 'a new album cannot start in the archive');

-- the term rollover: the functions decide who (the Executive Board); visitors cannot call them
select ok(not has_function_privilege('anon', 'public.roll_over_term(text, date, date, uuid[])', 'execute'), 'anon cannot run the rollover');
select ok(not has_function_privilege('anon', 'public.rollover_preview()', 'execute'), 'anon cannot preview the rollover');
select ok(not has_column_privilege('authenticated', 'public.albums', 'created_by', 'update'), 'authenticated cannot change an album''s author');
select ok(not has_table_privilege('authenticated', 'public.album_slugs', 'insert'), 'aliases are written by the rename trigger only');

-- magazine: visitors read the RPC only; editors write content columns, never authorship
select ok(not has_table_privilege('anon', 'public.magazine_issues', 'select'), 'anon cannot read magazine_issues');
select ok(has_function_privilege('anon', 'public.magazine_public()', 'execute'), 'anon can read the public shelf');
select ok(not has_column_privilege('authenticated', 'public.magazine_issues', 'created_by', 'insert'), 'authenticated cannot choose an edition''s author');
select ok(not has_column_privilege('authenticated', 'public.magazine_issues', 'id', 'update'), 'an edition cannot be re-keyed');

-- magazine counters: written and read through the two RPCs only
select ok(not has_table_privilege('anon', 'public.magazine_sessions', 'select'), 'anon cannot read magazine_sessions');
select ok(not has_table_privilege('authenticated', 'public.magazine_sessions', 'select'), 'authenticated cannot read magazine_sessions');
select ok(not has_table_privilege('authenticated', 'public.magazine_stats', 'update'), 'authenticated cannot edit the counters');
select ok(has_function_privilege('anon', 'public.magazine_track(uuid, text, text, int)', 'execute'), 'anon can track a reading session');
select ok(not has_function_privilege('anon', 'public.magazine_insights(text)', 'execute'), 'anon cannot read the insights');

-- public forms (sign-ups, stories, orders): anon writes through the RPCs only and reads nothing;
-- triage edits are limited to the status and notes columns; the receipt bucket check is anon-callable
select ok(not has_table_privilege('anon', 'public.signups', 'select'), 'anon cannot read signups');
select ok(not has_table_privilege('anon', 'public.stories', 'select'), 'anon cannot read stories');
select ok(not has_table_privilege('anon', 'public.orders', 'select'), 'anon cannot read orders');
select ok(not has_table_privilege('authenticated', 'public.orders', 'insert'), 'authenticated cannot insert orders directly');
select ok(not has_table_privilege('authenticated', 'public.stories', 'insert'), 'authenticated cannot insert stories directly');
select ok(not has_column_privilege('authenticated', 'public.orders', 'subtotal', 'update'), 'an order''s subtotal cannot be edited');
select ok(not has_column_privilege('authenticated', 'public.orders', 'receipt_path', 'update'), 'an order''s receipt cannot be re-pathed');
select ok(has_function_privilege('anon', 'public.submit_signup(text, text, text, text, text)', 'execute'), 'anon can join the waitlist');
select ok(has_function_privilege('anon', 'public.submit_story(text, text, text, text, text, text, text, text, text)', 'execute'), 'anon can send a story');
select ok(has_function_privilege('anon', 'public.submit_order(text, text, text, text, jsonb, boolean, text, text, text, text, int, text)', 'execute'), 'anon can place an order');
select ok(has_function_privilege('anon', 'app.receipt_upload_ok(text)', 'execute'), 'the receipt upload policy can run as anon');
select ok(not has_function_privilege('anon', 'app.can_triage(text)', 'execute'), 'anon cannot ask who may triage');
select ok(not has_function_privilege('anon', 'app.notify_signup(uuid, text)', 'execute'), 'anon cannot write a waitlist notification directly');
select ok(not has_function_privilege('authenticated', 'app.notify_signup(uuid, text)', 'execute'), 'nor can a signed-in account: only the sign-up itself does');
select ok(has_function_privilege('anon', 'public.stories_public()', 'execute'), 'anon can read the published stories');
select ok(not has_column_privilege('authenticated', 'public.stories', 'story', 'update'), 'the submitted story text cannot be edited (the public copy can)');

-- content blocks: visitors read the RPC only; editors read their rows and write through the
-- three functions, never the table
select ok(not has_table_privilege('anon', 'public.content_blocks', 'select'), 'anon cannot read content_blocks');
select ok(has_table_privilege('authenticated', 'public.content_blocks', 'select'), 'authenticated reads content_blocks (RLS narrows it to editors)');
select ok(not has_table_privilege('authenticated', 'public.content_blocks', 'update'), 'authenticated cannot update content_blocks directly');
select ok(not has_table_privilege('authenticated', 'public.content_blocks', 'insert'), 'authenticated cannot create a content block');
select ok(has_function_privilege('anon', 'public.content_public()', 'execute'), 'anon can read the published content');
select ok(not has_function_privilege('anon', 'public.publish_content(text, jsonb, timestamptz)', 'execute'), 'anon cannot publish content');
select ok(not has_function_privilege('anon', 'app.can_edit_content(text)', 'execute'), 'anon cannot ask who may edit content');

-- events: visitors read the RPC only; editors write the content columns, never the link history
select ok(not has_table_privilege('anon', 'public.events', 'select'), 'anon cannot read events');
select ok(not has_table_privilege('anon', 'public.event_slugs', 'select'), 'anon cannot read event_slugs');
select ok(has_table_privilege('authenticated', 'public.events', 'select'), 'authenticated reads events (RLS narrows it to editors)');
select ok(has_column_privilege('authenticated', 'public.events', 'title', 'update'), 'authenticated updates events.title');
select ok(not has_column_privilege('authenticated', 'public.events', 'created_by', 'update'), 'authenticated cannot update events.created_by');
select ok(not has_column_privilege('authenticated', 'public.events', 'id', 'insert'), 'authenticated cannot choose an event id');
select ok(not has_table_privilege('authenticated', 'public.event_slugs', 'insert'), 'authenticated cannot write event_slugs');
select ok(has_function_privilege('anon', 'public.events_public()', 'execute'), 'anon can read the published events');
select ok(not has_function_privilege('anon', 'app.can_edit_event(uuid)', 'execute'), 'anon cannot ask who may edit an event');

-- the exchange exam: anon holds nothing; the exam officers write an exam's own columns, put the
-- questions in order and take questions and IDs away; the key, the list, the papers and the
-- answers are written by the functions only, and so is a profile's student ID
select ok(not has_any_column_privilege('anon', 'public.exams', 'select, insert, update, references') and not has_table_privilege('anon', 'public.exams', 'delete, truncate, trigger'), 'anon holds nothing on exams');
select ok(not has_any_column_privilege('anon', 'public.exam_questions', 'select, insert, update, references') and not has_table_privilege('anon', 'public.exam_questions', 'delete, truncate, trigger'), 'anon holds nothing on exam_questions');
select ok(not has_any_column_privilege('anon', 'public.exam_key', 'select, insert, update, references') and not has_table_privilege('anon', 'public.exam_key', 'delete, truncate, trigger'), 'anon holds nothing on exam_key');
select ok(not has_any_column_privilege('anon', 'public.exam_registrations', 'select, insert, update, references') and not has_table_privilege('anon', 'public.exam_registrations', 'delete, truncate, trigger'), 'anon holds nothing on exam_registrations');
select ok(not has_any_column_privilege('anon', 'public.exam_attempts', 'select, insert, update, references') and not has_table_privilege('anon', 'public.exam_attempts', 'delete, truncate, trigger'), 'anon holds nothing on exam_attempts');
select ok(not has_any_column_privilege('anon', 'public.exam_answers', 'select, insert, update, references') and not has_table_privilege('anon', 'public.exam_answers', 'delete, truncate, trigger'), 'anon holds nothing on exam_answers');
select ok(has_table_privilege('authenticated', 'public.exams', 'select'), 'authenticated reads exams (RLS narrows it to the exam officers)');
select ok(has_column_privilege('authenticated', 'public.exams', 'start_code', 'update'), 'authenticated updates exams.start_code');
select ok(not has_column_privilege('authenticated', 'public.exams', 'term_id', 'insert'), 'authenticated cannot choose an exam''s term');
select ok(not has_column_privilege('authenticated', 'public.exams', 'created_by', 'update'), 'authenticated cannot change an exam''s author');
select ok(has_column_privilege('authenticated', 'public.exam_questions', 'sort', 'update'), 'authenticated puts the questions in order');
select ok(not has_column_privilege('authenticated', 'public.exam_questions', 'body', 'update'), 'authenticated cannot reword a question directly');
select ok(not has_column_privilege('authenticated', 'public.exam_questions', 'options', 'update'), 'authenticated cannot change a question''s options directly');
select ok(not has_any_column_privilege('authenticated', 'public.exam_questions', 'insert'), 'a question is added through the function only');
select ok(not has_any_column_privilege('authenticated', 'public.exam_key', 'insert, update') and not has_table_privilege('authenticated', 'public.exam_key', 'delete'), 'authenticated cannot write the key directly');
select ok(not has_any_column_privilege('authenticated', 'public.exam_registrations', 'insert, update'), 'authenticated cannot add or change an ID on the list directly');
select ok(has_table_privilege('authenticated', 'public.exam_registrations', 'delete'), 'authenticated takes an ID off the list (the exam officers, by policy)');
select ok(not has_any_column_privilege('authenticated', 'public.exam_attempts', 'insert, update') and not has_table_privilege('authenticated', 'public.exam_attempts', 'delete'), 'authenticated cannot write a paper directly');
select ok(not has_any_column_privilege('authenticated', 'public.exam_answers', 'insert, update') and not has_table_privilege('authenticated', 'public.exam_answers', 'delete'), 'authenticated cannot write an answer directly');
select ok(not has_column_privilege('authenticated', 'public.profiles', 'student_id', 'update'), 'authenticated cannot update a profile''s student ID');
select ok(not has_table_privilege('anon', 'app.exam_tries', 'select') and not has_table_privilege('authenticated', 'app.exam_tries', 'select'), 'no API role reads the wrong tries');
select ok(not has_function_privilege('anon', 'public.exam_door(text)', 'execute'), 'anon cannot come to an exam''s door');
select ok(not has_function_privilege('anon', 'public.exam_save_details(text, text, text, text, text)', 'execute'), 'anon cannot check a student ID against the list');
select ok(not has_function_privilege('anon', 'public.exam_start(text, text, boolean, boolean)', 'execute'), 'anon cannot start an exam');
select ok(not has_function_privilege('anon', 'public.exam_paper(text)', 'execute'), 'anon cannot read a paper');
select ok(not has_function_privilege('anon', 'public.exam_save(text, jsonb, boolean, boolean, boolean)', 'execute'), 'anon cannot save an answer');
select ok(not has_function_privilege('anon', 'public.exam_left(text, int, int)', 'execute'), 'anon cannot send a count of leaves');
select ok(not has_function_privilege('anon', 'public.save_exam_question(uuid, uuid, text, jsonb, int, boolean, jsonb)', 'execute'), 'anon cannot write a question');
select ok(not has_function_privilege('anon', 'public.import_exam_questions(uuid, jsonb)', 'execute'), 'anon cannot import questions');
select ok(not has_function_privilege('anon', 'public.exam_add_registrations(uuid, text[])', 'execute'), 'anon cannot put IDs on the list');
select ok(not has_function_privilege('anon', 'public.exam_release_registration(uuid)', 'execute'), 'anon cannot free an ID');
select ok(not has_function_privilege('anon', 'public.exam_registration_list(uuid)', 'execute'), 'anon cannot read the list of IDs');
select ok(not has_function_privilege('anon', 'public.exam_results(uuid)', 'execute'), 'anon cannot read the results');
select ok(not has_function_privilege('anon', 'public.exam_sheet(uuid)', 'execute'), 'anon cannot read a marked paper');
select ok(not has_function_privilege('anon', 'public.exam_question_stats(uuid)', 'execute'), 'anon cannot read the question figures');
select ok(not has_function_privilege('anon', 'public.exam_delete_attempt(uuid)', 'execute'), 'anon cannot delete a paper');
select ok(has_function_privilege('authenticated', 'public.exam_door(text)', 'execute'), 'a signed-in student can come to the door');
select ok(not has_function_privilege('anon', 'app.is_exam_officer()', 'execute'), 'anon cannot ask who is an exam officer');
select ok(not has_function_privilege('authenticated', 'app.exam_by_word(text)', 'execute'), 'only the exam''s own functions look an exam up by its word');
select ok(not has_function_privilege('authenticated', 'app.clear_exam_rows(uuid)', 'execute'), 'only the rollover clears a term''s list, papers and answers');
-- the helpers of an exam's registered list: the officers read who helps; naming, removing and
-- everything a helper does go through the functions
select ok(not has_any_column_privilege('anon', 'public.exam_helpers', 'select, insert, update, references') and not has_table_privilege('anon', 'public.exam_helpers', 'delete, truncate, trigger'), 'anon holds nothing on exam_helpers');
select ok(has_table_privilege('authenticated', 'public.exam_helpers', 'select'), 'authenticated reads exam_helpers (RLS narrows it to the exam officers)');
select ok(not has_any_column_privilege('authenticated', 'public.exam_helpers', 'insert, update') and not has_table_privilege('authenticated', 'public.exam_helpers', 'delete'), 'authenticated cannot name or remove a helper directly');
select ok(not has_function_privilege('anon', 'public.exam_add_helper(uuid, text)', 'execute') and not has_function_privilege('anon', 'public.exam_remove_helper(uuid, uuid)', 'execute'), 'anon cannot name or remove a helper');
select ok(not has_function_privilege('anon', 'public.exam_helper_list(uuid)', 'execute'), 'anon cannot read who helps');
select ok(not has_function_privilege('anon', 'public.exam_helper_exams()', 'execute'), 'anon cannot ask which exams it helps with');
select ok(not has_function_privilege('anon', 'public.exam_remove_registration(uuid)', 'execute'), 'anon cannot take an ID off the list');
select ok(not has_function_privilege('authenticated', 'app.can_edit_exam_list(uuid)', 'execute') and not has_function_privilege('authenticated', 'app.is_exam_helper(uuid)', 'execute'), 'only the list''s own functions ask who may work on it');
-- the exam's sections, passages and pictures: a passage is read and removed by the exam officers
-- and written by its function only; a question's section, passage and picture likewise
select ok(not has_any_column_privilege('anon', 'public.exam_passages', 'select, insert, update, references') and not has_table_privilege('anon', 'public.exam_passages', 'delete, truncate, trigger'), 'anon holds nothing on exam_passages');
select ok(has_table_privilege('authenticated', 'public.exam_passages', 'select'), 'authenticated reads exam_passages (RLS narrows it to the exam officers)');
select ok(not has_any_column_privilege('authenticated', 'public.exam_passages', 'insert, update'), 'authenticated cannot write a passage directly');
select ok(has_table_privilege('authenticated', 'public.exam_passages', 'delete'), 'authenticated removes a passage (the exam officers, by policy)');
select ok(not has_column_privilege('authenticated', 'public.exam_questions', 'section', 'update') and not has_column_privilege('authenticated', 'public.exam_questions', 'image_path', 'update'), 'authenticated cannot move a question to another section or change its picture directly');
select ok(not has_function_privilege('anon', 'public.save_exam_passage(uuid, uuid, text, text, text, text)', 'execute'), 'anon cannot write a passage');
-- the exam's topics: a question's topic and a passage's are written by their functions only
select ok(not has_column_privilege('authenticated', 'public.exam_questions', 'topic', 'update'), 'authenticated cannot move a question to another topic directly');
select ok(not has_column_privilege('authenticated', 'public.exam_passages', 'topic', 'update'), 'authenticated cannot move a passage to another topic directly');
select ok(not has_function_privilege('authenticated', 'app.tidy_exam_topic(text)', 'execute'), 'only the exam''s own functions tidy a topic''s name');
select ok(not has_function_privilege('authenticated', 'app.exam_result_rows(uuid, uuid)', 'execute'), 'only the officers'' functions mark the papers');
-- the exam's contracts and the students' preferences: a contract is read, changed and removed by
-- the exam officers and added by its function only; a pick is written by the taker's function alone
select ok(not has_any_column_privilege('anon', 'public.exam_contracts', 'select, insert, update, references') and not has_table_privilege('anon', 'public.exam_contracts', 'delete, truncate, trigger'), 'anon holds nothing on exam_contracts');
select ok(not has_any_column_privilege('anon', 'public.exam_contract_picks', 'select, insert, update, references') and not has_table_privilege('anon', 'public.exam_contract_picks', 'delete, truncate, trigger'), 'anon holds nothing on exam_contract_picks');
select ok(has_table_privilege('authenticated', 'public.exam_contracts', 'select'), 'authenticated reads exam_contracts (RLS narrows it to the exam officers)');
select ok(has_column_privilege('authenticated', 'public.exam_contracts', 'country', 'update') and has_column_privilege('authenticated', 'public.exam_contracts', 'places', 'update'), 'authenticated corrects a contract''s country and its number of places');
select ok(not has_column_privilege('authenticated', 'public.exam_contracts', 'exam_id', 'update'), 'authenticated cannot move a contract to another exam');
select ok(not has_any_column_privilege('authenticated', 'public.exam_contracts', 'insert'), 'a contract is added through the function only');
select ok(has_table_privilege('authenticated', 'public.exam_contracts', 'delete'), 'authenticated removes a contract (the exam officers, by policy)');
select ok(not has_any_column_privilege('authenticated', 'public.exam_contract_picks', 'insert, update') and not has_table_privilege('authenticated', 'public.exam_contract_picks', 'delete'), 'authenticated cannot write a pick directly');
select ok(not has_function_privilege('anon', 'public.exam_preferences(text)', 'execute'), 'anon cannot read an exam''s contracts');
select ok(not has_function_privilege('anon', 'public.exam_save_preferences(text, jsonb, boolean, boolean)', 'execute'), 'anon cannot save preferences');
select ok(not has_function_privilege('anon', 'public.import_exam_contracts(uuid, jsonb)', 'execute'), 'anon cannot add contracts');
select ok(not has_function_privilege('anon', 'public.exam_preference_list(uuid)', 'execute'), 'anon cannot read the students'' preferences');
select ok(not has_function_privilege('authenticated', 'app.exam_preferences_ok(uuid, uuid, boolean, boolean)', 'execute'), 'only the exam''s own functions judge a student''s preferences');

select * from finish();
rollback;
