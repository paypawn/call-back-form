const { createNetlifyHandler } = require('../../api/lib/netlify-bridge');
exports.handler = createNetlifyHandler(require('../../api/send-email'));
