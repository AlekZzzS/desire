const app = require('./app');
const store = require('./storage/memoryStore');

const port = process.env.PORT || 3000;

const seedData = store.seed();

app.listen(port, () => {
  console.log(`Server listening on :${port}`);
  console.log('Seed data:', seedData);
});
