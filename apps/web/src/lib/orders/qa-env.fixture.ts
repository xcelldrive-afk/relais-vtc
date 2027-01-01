/** Configuration fictive pour tester le garde-fou sans service distant. */
export const qaPilotFixture = {
 VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"release/pilote-chauffeurs-v1",RELAIS_PILOT:"1",
 RELAIS_PILOT_DB_HOST:"ep-pilot.eu-central-1.aws.neon.tech",RELAIS_PILOT_DB_NAME:"relais_pilote",
 RELAIS_PILOT_AUTH_URL:"https://ep-pilot.neon.tech/auth",NEON_AUTH_BASE_URL:"https://ep-pilot.neon.tech/auth",
 DATABASE_URL:"postgresql://test:fixture@ep-pilot-pooler.eu-central-1.aws.neon.tech/relais_pilote",
 NEON_AUTH_COOKIE_SECRET:"x".repeat(40),
};
