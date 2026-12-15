-- The site's gate moves from the keypad to "Sign in with Google".
-- Each one-time state now says which sign-in made it: the site login or the calendar connection.
ALTER TABLE oauth_states ADD COLUMN purpose TEXT NOT NULL DEFAULT 'calendar' CHECK (purpose IN ('calendar', 'login'));

-- End every session the keypad gave out, so each browser signs in with Google once.
DELETE FROM sessions;

-- The keypad's site-wide try counter isn't used any more.
DROP TABLE IF EXISTS global_tries;
DELETE FROM failed_tries WHERE kind = 'unlock';
