-- Runs once, on the first start of an empty volume.
-- A separate database for the API tests (TEST_DATABASE_URL) so they never touch dev data.
CREATE DATABASE abucaynon_test;
