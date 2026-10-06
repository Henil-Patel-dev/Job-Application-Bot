const greenhouseAdapter = require('./GreenhouseAdapter');

const adapters = [
  greenhouseAdapter
];

const getAdapterForUrl = (url) => {
  return adapters.find(adapter => adapter.canHandle(url));
};

module.exports = {
  getAdapterForUrl,
  adapters
};
