const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates that a required text field is non-empty and meets minimum length.
 */
export function validateRequiredText(value, fieldLabel, minLength = 2) {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed) {
    return `${fieldLabel} is required.`;
  }
  if (trimmed.length < minLength) {
    return `${fieldLabel} must be at least ${minLength} characters.`;
  }
  return '';
}

/**
 * Validates an email address format.
 */
export function validateEmail(email) {
  const trimmed = typeof email === 'string' ? email.trim() : '';
  if (!trimmed) {
    return 'Email address is required.';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return '';
}

/**
 * Validates the user profile modal form.
 */
export function validateAuthForm({ name, email }) {
  const errors = {};
  const nameError = validateRequiredText(name, 'Full name', 2);
  const emailError = validateEmail(email);

  if (nameError) errors.name = nameError;
  if (emailError) errors.email = emailError;

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates job application tracker form inputs.
 */
export function validateApplicationForm({ company, role, date }, { requireDate = false } = {}) {
  const errors = {};
  const companyError = validateRequiredText(company, 'Company name', 2);
  const roleError = validateRequiredText(role, 'Job role', 2);

  if (companyError) errors.company = companyError;
  if (roleError) errors.role = roleError;

  if (requireDate) {
    const trimmedDate = typeof date === 'string' ? date.trim() : '';
    if (!trimmedDate) {
      errors.date = 'Application date is required.';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
