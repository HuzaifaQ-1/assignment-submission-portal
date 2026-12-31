const path = require('node:path');
const { createApp } = require('./app');
const { createSubmissionStore } = require('./store');

const port = Number(process.env.PORT || 3000);
const directory = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const store = createSubmissionStore(path.join(directory, 'submissions.json'));

createApp(store).listen(port, '0.0.0.0', () => {
  console.log(`Assignment portal listening on port ${port}`);
});
