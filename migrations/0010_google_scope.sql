-- Which Google permission the stored token has, so the page can ask to reconnect when it's missing one.
ALTER TABLE google_tokens ADD COLUMN scope TEXT;
