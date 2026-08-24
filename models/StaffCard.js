const mongoose = require('mongoose');

const staffCardSchema = new mongoose.Schema({
    userId: { type: String, required: true, unique: true },
    staffName: { type: String, required: true },
    team: { type: String, required: true },
    rank: { type: String, required: true },
    issueDate: { type: String, required: true },
    cardMessageId: { type: String, default: null }
});

module.exports = mongoose.model('StaffCard', staffCardSchema);
