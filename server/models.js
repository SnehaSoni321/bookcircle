const mongoose = require('mongoose');
const bookSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true }, author: { type: String, default: '' },
  owner: { type: String, required: true, trim: true }, location: { type: String, required: true, trim: true },
  status: { type: String, enum: ['available', 'loaned'], default: 'available' }, createdAt: { type: Date, default: Date.now }
});
const loanSchema = new mongoose.Schema({
  book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true }, lender: { type: String, required: true },
  borrower: { type: String, required: true }, outAt: { type: Date, default: Date.now }, dueAt: { type: Date, required: true },
  returnedAt: { type: Date, default: null }
});
const waitlistSchema = new mongoose.Schema({
  book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
  memberName: { type: String, required: true, trim: true },
  normalizedName: { type: String, required: true, trim: true },
  joinedAt: { type: Date, default: Date.now }
});
waitlistSchema.index({ book: 1, normalizedName: 1 }, { unique: true });

module.exports = {
  Book: mongoose.model('Book', bookSchema),
  Loan: mongoose.model('Loan', loanSchema),
  WaitlistEntry: mongoose.model('WaitlistEntry', waitlistSchema)
};
