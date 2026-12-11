const Donation = require('../models/Donation');
const { sendDonationReceipt } = require('./email');

const pollInterval = 15_000;
const retryDelay = 15 * 60_000;
const batchSize = 10;
const maximumAttempts = 5;

async function sendQueuedDonationReceipts() {
  for (let index = 0; index < batchSize; index += 1) {
    const now = new Date();
    const nextAttemptAt = new Date(now.getTime() + retryDelay);
    // Claim each receipt in MongoDB so concurrent server instances cannot send it together.
    const donation = await Donation.findOneAndUpdate({
      status: 'paid', production: true, receiptEmailDueAt: { $lte: now }
    }, {
      $set: { receiptEmailDueAt: nextAttemptAt },
      $inc: { receiptEmailAttempts: 1 }
    }, { sort: { receiptEmailDueAt: 1 }, returnDocument: 'after', timestamps: false });
    if (!donation) return;

    const claim = { _id: donation._id, receiptEmailDueAt: nextAttemptAt };
    try {
      await sendDonationReceipt(donation);
    } catch (error) {
      const finalAttempt = donation.receiptEmailAttempts >= maximumAttempts;
      console.error('Donation receipt email failed.', donation.reference, error.code || 'MAIL_ERROR',
        finalAttempt ? 'Retry limit reached.' : 'Will retry.');
      if (finalAttempt) {
        await Donation.updateOne(claim, {
          $set: { receiptEmailFailedAt: new Date() },
          $unset: { receiptEmailDueAt: 1 }
        }, { timestamps: false });
      }
      continue;
    }

    await Donation.updateOne(claim, {
      $set: { receiptEmailSentAt: new Date() },
      $unset: { receiptEmailDueAt: 1 }
    }, { timestamps: false });
  }
}

function startDonationReceiptWorker() {
  async function run() {
    try {
      await sendQueuedDonationReceipts();
    } catch (error) {
      console.error('Unable to process queued donation receipts.', error.code || 'QUEUE_ERROR');
    } finally {
      setTimeout(run, pollInterval).unref();
    }
  }

  void run();
}

module.exports = { startDonationReceiptWorker };
