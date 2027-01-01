/**
 * Scraped jobs have no owner and are shared. A job a user typed in (with any URL
 * they like) is visible to that user ONLY: otherwise anyone could plant a job that
 * makes other people's auto-apply send their details and resume to it.
 */
const visibleTo = (userId) => ({ $or: [{ createdBy: null }, { createdBy: userId }] });
const withVisibility = (filter, userId) => ({ $and: [filter, visibleTo(userId)] });

module.exports = { visibleTo, withVisibility };
