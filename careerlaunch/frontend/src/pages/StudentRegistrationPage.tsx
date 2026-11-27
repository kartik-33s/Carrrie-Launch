import {AlertCircle, ArrowLeft, Briefcase, Plus, RefreshCw, X} from 'lucide-react';
import {useState, type FormEvent} from 'react';
import {useFlagsmithAvailability} from '../components/experimentation/CareerLaunchFlagsmithProvider';
import {ApiError} from '../services/apiClient';
import {submitStudentRegistration} from '../services/registrationService';
import type {Internship} from '../types/internship';
import type {PageRoute} from '../types/navigation';
import type {
  RegistrationFormErrors,
  RegistrationFormValues,
  StudentRegistration,
} from '../types/registration';

interface StudentRegistrationPageProps {
  internships: Internship[];
  selectedInternshipId?: string;
  onSubmitRegistration: (registration: StudentRegistration) => void;
  onNavigate: (route: PageRoute) => void;
  isInternshipsLoading?: boolean;
  internshipsError?: string | null;
  onRetryInternships?: () => void;
}

const GRADUATION_YEARS = ['2026', '2027', '2028', '2029', '2030'];
const SUGGESTED_SKILLS = ['React', 'TypeScript', 'Python', 'FastAPI', 'SQL', 'Figma'];

export function StudentRegistrationPage({
  internships,
  selectedInternshipId,
  onSubmitRegistration,
  onNavigate,
  isInternshipsLoading = false,
  internshipsError = null,
  onRetryInternships,
}: StudentRegistrationPageProps) {
  const {visitorId} = useFlagsmithAvailability();
  const [values, setValues] = useState<RegistrationFormValues>({
    fullName: '',
    email: '',
    college: '',
    course: '',
    graduationYear: '2027',
    skillsText: '',
    internshipId: selectedInternshipId ?? '',
  });
  const [skillsList, setSkillsList] = useState<string[]>([]);
  const [errors, setErrors] = useState<RegistrationFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const selectedInternship = internships.find((item) => item.id === values.internshipId);

  const addSkill = (rawSkill: string) => {
    const cleaned = rawSkill.trim();
    if (!cleaned) {
      return;
    }
    const exists = skillsList.some(
      (item) => item.toLowerCase() === cleaned.toLowerCase(),
    );
    if (!exists) {
      setSkillsList((prev) => [...prev, cleaned]);
      setErrors((prev) => ({...prev, skillsText: undefined}));
    }
  };

  const handleAddSkillFromInput = () => {
    if (!values.skillsText.trim()) {
      return;
    }
    values.skillsText
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .forEach(addSkill);
    setValues((prev) => ({...prev, skillsText: ''}));
  };

  const removeSkill = (skillToRemove: string) => {
    setSkillsList((prev) => prev.filter((item) => item !== skillToRemove));
  };

  const validate = (finalSkills: string[]): RegistrationFormErrors => {
    const nextErrors: RegistrationFormErrors = {};
    if (!values.fullName.trim()) {
      nextErrors.fullName = 'Full name is required.';
    }
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!values.email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!emailPattern.test(values.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!values.college.trim()) {
      nextErrors.college = 'College or university name is required.';
    }
    if (!values.course.trim()) {
      nextErrors.course = 'Course or degree program is required.';
    }
    if (!values.graduationYear.trim()) {
      nextErrors.graduationYear = 'Graduation year is required.';
    }
    if (finalSkills.length === 0) {
      nextErrors.skillsText = 'Add at least one skill.';
    }
    const trimmedInternshipId = values.internshipId.trim();
    if (trimmedInternshipId && !/^\d+$/.test(trimmedInternshipId)) {
      nextErrors.internshipId =
        'Selected internship ID is not a valid database record. Choose a listed role or General Student Profile.';
    }
    return nextErrors;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setSubmitError(null);

    const pendingSkills = values.skillsText
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    const mergedSkills = [...skillsList];
    pendingSkills.forEach((skill) => {
      if (!mergedSkills.some((existing) => existing.toLowerCase() === skill.toLowerCase())) {
        mergedSkills.push(skill);
      }
    });

    const validationErrors = validate(mergedSkills);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const trimmedInternshipId = values.internshipId.trim();
    const numericInternshipId = trimmedInternshipId
      ? Number(trimmedInternshipId)
      : null;

    setIsSubmitting(true);
    try {
      const response = await submitStudentRegistration({
        full_name: values.fullName.trim(),
        email: values.email.trim(),
        college: values.college.trim(),
        course: values.course.trim(),
        graduation_year: Number(values.graduationYear),
        skills: mergedSkills,
        internship_id: numericInternshipId,
        experiment_identity: visitorId,
      });

      const registration: StudentRegistration = {
        id: String(response.id),
        fullName: response.user.full_name,
        email: response.user.email,
        college: response.user.college,
        course: response.user.course,
        graduationYear: String(response.user.graduation_year),
        skills: response.user.skills,
        internshipId:
          response.internship_id !== null
            ? String(response.internship_id)
            : selectedInternship?.id,
        internshipTitle: response.internship?.title ?? selectedInternship?.title,
        companyName: response.internship?.company ?? selectedInternship?.company,
        submittedAt: response.created_at.slice(0, 10),
      };

      onSubmitRegistration(registration);
    } catch (error) {
      if (error instanceof ApiError) {
        setSubmitError(error.detail);
      } else if (error instanceof Error) {
        setSubmitError(
          `Unable to complete registration (${error.message}). Please ensure the FastAPI backend is running and try again.`,
        );
      } else {
        setSubmitError('Unable to complete registration. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-slate-50/70 py-12">
      <div className="mx-auto max-w-3xl px-6">
        <button
          type="button"
          onClick={() =>
            selectedInternship
              ? onNavigate({
                  name: 'internship-details',
                  internshipId: selectedInternship.id,
                })
              : onNavigate({name: 'internships'})
          }
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-blue-700 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{selectedInternship ? 'Back to Internship Details' : 'Back to Internships'}</span>
        </button>

        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div>
            <p className="text-xs font-semibold text-purple-700">Student Profile</p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Student Registration
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Complete your student details below to register through the CareerLaunch API.
            </p>
          </div>

          {selectedInternship && (
            <div className="mt-6 flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50/60 p-4">
              <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
              <div className="text-sm">
                <p className="font-semibold text-slate-900">
                  Applying for: {selectedInternship.title}
                </p>
                <p className="text-slate-600">
                  {selectedInternship.company} · {selectedInternship.location} ·{' '}
                  {selectedInternship.duration}
                </p>
              </div>
            </div>
          )}

          {internshipsError && internships.length === 0 ? (
            <div
              role="note"
              className="mt-6 flex items-start justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <p>
                  Internship listings could not be loaded ({internshipsError}). You can still
                  register a general student profile or retry loading roles.
                </p>
              </div>
              {onRetryInternships ? (
                <button
                  type="button"
                  onClick={onRetryInternships}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-white px-3 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {submitError && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <p>{submitError}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-6">
            <div>
              <label htmlFor="target-internship" className="block text-sm font-medium text-slate-800">
                Target Internship (Optional)
              </label>
              <select
                id="target-internship"
                value={values.internshipId}
                disabled={isInternshipsLoading && internships.length === 0}
                onChange={(event) => {
                  setValues((prev) => ({...prev, internshipId: event.target.value}));
                  setErrors((prev) => ({...prev, internshipId: undefined}));
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 disabled:bg-slate-50"
              >
                <option value="">
                  {isInternshipsLoading && internships.length === 0
                    ? 'Loading internship listings...'
                    : 'General Student Profile (No specific role)'}
                </option>
                {internships.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} — {item.company}
                  </option>
                ))}
              </select>
              {errors.internshipId && (
                <p className="mt-1.5 text-xs font-medium text-red-600">{errors.internshipId}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <label htmlFor="full-name" className="block text-sm font-medium text-slate-800">
                  Full Name
                </label>
                <input
                  id="full-name"
                  type="text"
                  value={values.fullName}
                  onChange={(event) => {
                    setValues((prev) => ({...prev, fullName: event.target.value}));
                    setErrors((prev) => ({...prev, fullName: undefined}));
                  }}
                  placeholder="e.g. Ananya Sharma"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                {errors.fullName && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">{errors.fullName}</p>
                )}
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-slate-800">
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  value={values.email}
                  onChange={(event) => {
                    setValues((prev) => ({...prev, email: event.target.value}));
                    setErrors((prev) => ({...prev, email: undefined}));
                  }}
                  placeholder="e.g. ananya@university.edu"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                {errors.email && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">{errors.email}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <label htmlFor="college" className="block text-sm font-medium text-slate-800">
                  College / University
                </label>
                <input
                  id="college"
                  type="text"
                  value={values.college}
                  onChange={(event) => {
                    setValues((prev) => ({...prev, college: event.target.value}));
                    setErrors((prev) => ({...prev, college: undefined}));
                  }}
                  placeholder="e.g. National Institute of Technology"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                {errors.college && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">{errors.college}</p>
                )}
              </div>

              <div>
                <label htmlFor="course" className="block text-sm font-medium text-slate-800">
                  Course / Major
                </label>
                <input
                  id="course"
                  type="text"
                  value={values.course}
                  onChange={(event) => {
                    setValues((prev) => ({...prev, course: event.target.value}));
                    setErrors((prev) => ({...prev, course: undefined}));
                  }}
                  placeholder="e.g. B.Tech Computer Science"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                {errors.course && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">{errors.course}</p>
                )}
              </div>
            </div>

            <div className="sm:max-w-xs">
              <label htmlFor="graduation-year" className="block text-sm font-medium text-slate-800">
                Graduation Year
              </label>
              <select
                id="graduation-year"
                value={values.graduationYear}
                onChange={(event) =>
                  setValues((prev) => ({...prev, graduationYear: event.target.value}))
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              >
                {GRADUATION_YEARS.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              {errors.graduationYear && (
                <p className="mt-1.5 text-xs font-medium text-red-600">{errors.graduationYear}</p>
              )}
            </div>

            <div>
              <label htmlFor="skills-input" className="block text-sm font-medium text-slate-800">
                Skills
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="skills-input"
                  type="text"
                  value={values.skillsText}
                  onChange={(event) => {
                    setValues((prev) => ({...prev, skillsText: event.target.value}));
                    setErrors((prev) => ({...prev, skillsText: undefined}));
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      handleAddSkillFromInput();
                    }
                  }}
                  placeholder="Type a skill (e.g. React, Python) and click Add"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-600/15"
                />
                <button
                  type="button"
                  onClick={handleAddSkillFromInput}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>Quick add:</span>
                {SUGGESTED_SKILLS.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => addSkill(skill)}
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-1 font-medium text-slate-700 transition-colors hover:border-purple-300 hover:text-purple-700 cursor-pointer"
                  >
                    + {skill}
                  </button>
                ))}
              </div>

              {skillsList.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {skillsList.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800"
                    >
                      <span>{skill}</span>
                      <button
                        type="button"
                        onClick={() => removeSkill(skill)}
                        aria-label={`Remove ${skill}`}
                        className="text-blue-700 hover:text-blue-900 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {errors.skillsText && (
                <p className="mt-1.5 text-xs font-medium text-red-600">{errors.skillsText}</p>
              )}
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => onNavigate({name: 'internships'})}
                disabled={isSubmitting}
                className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:from-blue-700 hover:to-purple-700 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? 'Submitting...' : 'Submit Registration'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
