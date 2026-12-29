export const textReasons = {
  hate: 'Hate speech or racism',
  harassment: 'Harassment',
  spam: 'Spam or advertising',
  inappropriate: 'Grossly inappropriate content',
  other: 'Other',
};

export const bookReasons = {
  title: 'Incorrect title',
  author: 'Incorrect author',
  isbn: 'Incorrect ISBN',
  pages: 'Incorrect page count',
  book_other: 'Other book information',
};

export const reasons = { ...textReasons, ...bookReasons, admin: 'Hidden by administrator' };
