"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";
import Select from "react-select";
import "flag-icons/css/flag-icons.min.css";
import countryList from "react-select-country-list";
import { useRouter } from "next/navigation";
import { AlertCircle, BookOpen, CheckCircle2, FileText, Lock, Upload, X } from "lucide-react";

import {
  getPublicAcademicCourses,
  submitEnrollment,
  type PublicAcademicCourse,
} from "../services/api";

const schema = z.object({
  courseId: z.string().optional(),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  nationalId: z.string().min(1, "National ID is required"),
  countryOfResidence: z.string().min(1, "Country is required"),
  phoneNumber: z.string().min(1, "Phone number is required"),
  email: z.string().email("Invalid email address"),
  city: z.string().min(1, "City is required"),
  birthCity: z.string().min(1, "Birth city is required"),
});

type FormData = z.infer<typeof schema>;

export const EnrollmentForm = () => {
  const router = useRouter();
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [courses, setCourses] = useState<PublicAcademicCourse[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [submitError, setSubmitError] = useState("");
  const [docFiles, setDocFiles] = useState<Record<string, File[]>>({});
  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      courseId: "",
      firstName: "",
      lastName: "",
      nationalId: "",
      countryOfResidence: "",
      phoneNumber: "",
      email: "",
      city: "",
      birthCity: "",
    },
  });

  const selectedCourseId = watch("courseId");
  const selectedCourse = useMemo(
    () => courses.find((c) => c._id === selectedCourseId) ?? null,
    [courses, selectedCourseId],
  );

  useEffect(() => {
    setDocFiles({});
  }, [selectedCourseId]);

  useEffect(() => {
    void getPublicAcademicCourses()
      .then((res) => {
        const list = res.courses ?? [];
        setCourses(list);
        if (list.length > 0) {
          setValue("courseId", list[0]._id);
        }
      })
      .catch(() => setCourses([]))
      .finally(() => setLoadingCourses(false));
  }, [setValue]);

  const options = useMemo(() => {
    const list = countryList().getData();

    return list.map((country) => ({
      value: country.label,
      label: (
        <div className="flex items-center gap-2 text-gray-900">
          <span className={`fi fi-${country.value.toLowerCase()}`} />
          {country.label}
        </div>
      ),
    }));
  }, []);

  const selectCustomStyles = useMemo(
    () => ({
      control: (base: any, state: any) => ({
        ...base,
        borderRadius: "0.75rem",
        padding: "3px 4px",
        borderColor: errors.countryOfResidence
          ? "#FF0000"
          : state.isFocused
            ? "#008A2E"
            : "#D1D5DB",
        boxShadow: state.isFocused ? "0 0 0 2px rgba(0, 138, 46, 0.2)" : "none",
        backgroundColor: "#FFFFFF",
        "&:hover": {
          borderColor: "#008A2E",
        },
      }),
      singleValue: (base: any) => ({
        ...base,
        color: "#111827",
      }),
      input: (base: any) => ({
        ...base,
        color: "#111827",
      }),
      placeholder: (base: any) => ({
        ...base,
        color: "#9CA3AF",
      }),
      menu: (base: any) => ({
        ...base,
        backgroundColor: "#FFFFFF",
        borderRadius: "0.75rem",
        boxShadow:
          "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
        zIndex: 50,
        overflow: "hidden",
      }),
      option: (base: any, state: any) => ({
        ...base,
        backgroundColor: state.isSelected
          ? "#008A2E"
          : state.isFocused
            ? "#F3F4F6"
            : "#FFFFFF",
        color: state.isSelected ? "#FFFFFF" : "#111827",
        cursor: "pointer",
        "&:active": {
          backgroundColor: "#008A2E",
          color: "#FFFFFF",
        },
      }),
    }),
    [errors.countryOfResidence],
  );

  const handleAddFiles = (reqKey: string, maxFiles: number, picked: FileList | null) => {
    if (!picked || picked.length === 0) return;
    setDocFiles((prev) => {
      const existing = prev[reqKey] ?? [];
      const next = [...existing, ...Array.from(picked)].slice(0, maxFiles);
      return { ...prev, [reqKey]: next };
    });
  };

  const handleRemoveFile = (reqKey: string, index: number) => {
    setDocFiles((prev) => {
      const existing = prev[reqKey] ?? [];
      return {
        ...prev,
        [reqKey]: existing.filter((_, idx) => idx !== index),
      };
    });
  };

  const onSubmit = async (data: FormData) => {
    setSubmitError("");
    if (courses.length > 0 && !data.courseId) {
      setSubmitError("Please select the course you are applying for.");
      return;
    }

    const requirements = selectedCourse?.requiredDocuments ?? [];
    for (const req of requirements) {
      if (req.required && (docFiles[req.key]?.length ?? 0) === 0) {
        setSubmitError(`Please upload ${req.label}.`);
        return;
      }
    }

    try {
      const hasFiles = Object.values(docFiles).some((list) => list.length > 0);
      if (requirements.length > 0 || hasFiles) {
        const fd = new globalThis.FormData();
        fd.append("firstName", data.firstName);
        fd.append("lastName", data.lastName);
        fd.append("nationalId", data.nationalId);
        fd.append("countryOfResidence", data.countryOfResidence);
        fd.append("phoneNumber", data.phoneNumber);
        fd.append("email", data.email);
        fd.append("city", data.city);
        fd.append("birthCity", data.birthCity);
        if (data.courseId) {
          fd.append("courseId", data.courseId);
        }
        for (const req of requirements) {
          const files = docFiles[req.key] ?? [];
          for (const file of files) {
            fd.append(`doc:${req.key}`, file);
          }
        }
        await submitEnrollment(fd);
      } else {
        await submitEnrollment({
          ...data,
          courseId: data.courseId || undefined,
        });
      }
      setShowSuccessDialog(true);
      reset();
      setDocFiles({});
      if (courses.length > 0) {
        setValue("courseId", courses[0]._id);
      }
    } catch (error: unknown) {
      console.error(error);
      const axiosErr = error as { response?: { data?: { error?: string } } };
      const msg = axiosErr.response?.data?.error || "Failed to submit enrollment.";
      setSubmitError(msg);
    }
  };

  return (
    <>
      <div className="w-full max-w-2xl mx-auto shadow-2xl p-8 bg-white rounded-3xl border border-gray-100">
        <div className="flex flex-col gap-4 pb-6 items-center text-center">
          <img
            alt="Logo"
            className="w-20 h-20 object-contain drop-shadow-md"
            src="/android-chrome-512x512.png"
          />
          <div>
            <h2 className="text-3xl font-bold text-primary">
              Student Enrollment
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Please fill out the form below to enroll.
            </p>
          </div>
        </div>
        <form className="flex flex-col gap-6" onSubmit={handleSubmit(onSubmit)}>
          {!loadingCourses && courses.length > 0 && (
            <div className="flex flex-col gap-2 rounded-2xl border border-primary/20 bg-primary/5 p-4">
              <label className="flex items-center gap-2 text-sm font-bold text-primary">
                <BookOpen size={16} />
                Course Applying For
              </label>
              <Controller
                control={control}
                name="courseId"
                render={({ field }) => (
                  <select
                    {...field}
                    value={field.value ?? ""}
                    className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    {courses.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.code} — {c.title}
                      </option>
                    ))}
                  </select>
                )}
              />
              {selectedCourse?.description && (
                <p className="text-xs text-gray-600">{selectedCourse.description}</p>
              )}
              {selectedCourse && selectedCourse.prerequisites.length > 0 && (
                <div className="mt-1 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <Lock size={14} className="mt-0.5 shrink-0 text-amber-600" />
                  <div>
                    <span className="font-bold">Prerequisite required:</span>{" "}
                    {selectedCourse.prerequisites
                      .map((p) => `${p.title} (${p.code})`)
                      .join(", ")}
                    . Your application will only be accepted if you have completed{" "}
                    {selectedCourse.prerequisites.length === 1 ? "this course" : "these courses"}.
                  </div>
                </div>
              )}
            </div>
          )}

          {submitError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="flex gap-4">
            <div className="flex flex-col gap-1 flex-1">
              <label className="text-sm font-medium text-gray-700">
                First Name
              </label>
              <Controller
                control={control}
                name="firstName"
                render={({ field }) => (
                  <input
                    {...field}
                    className={`w-full border rounded-xl px-4 py-3 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary transition-colors ${errors.firstName ? "border-secondary" : "border-gray-300"}`}
                    placeholder="e.g. John"
                    value={field.value ?? ""}
                  />
                )}
              />
              {errors.firstName && (
                <span className="text-xs text-secondary">
                  {errors.firstName.message}
                </span>
              )}
            </div>
            <div className="flex flex-col gap-1 flex-1">
              <label className="text-sm font-medium text-gray-700">
                Last Name
              </label>
              <Controller
                control={control}
                name="lastName"
                render={({ field }) => (
                  <input
                    {...field}
                    className={`w-full border rounded-xl px-4 py-3 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary transition-colors ${errors.lastName ? "border-secondary" : "border-gray-300"}`}
                    placeholder="e.g. Moyo"
                    value={field.value ?? ""}
                  />
                )}
              />
              {errors.lastName && (
                <span className="text-xs text-secondary">
                  {errors.lastName.message}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">
              National ID
            </label>
            <Controller
              control={control}
              name="nationalId"
              render={({ field }) => (
                <input
                  {...field}
                  className={`w-full border rounded-xl px-4 py-3 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary transition-colors ${errors.nationalId ? "border-secondary" : "border-gray-300"}`}
                  placeholder="e.g. 63-1234567-X-00"
                  value={field.value ?? ""}
                />
              )}
            />
            {errors.nationalId && (
              <span className="text-xs text-secondary">
                {errors.nationalId.message}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm text-gray-700 font-medium">
              Country of Residence
            </label>
            <Controller
              control={control}
              name="countryOfResidence"
              render={({ field }) => (
                <Select
                  options={options}
                  placeholder="Select your country..."
                  styles={selectCustomStyles}
                  value={options.find((c) => c.value === field.value) || null}
                  onChange={(selected: any) =>
                    field.onChange(selected?.value || "")
                  }
                />
              )}
            />
            {errors.countryOfResidence && (
              <p className="text-xs text-secondary">
                {errors.countryOfResidence.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">
              Email Address
            </label>
            <Controller
              control={control}
              name="email"
              render={({ field }) => (
                <input
                  {...field}
                  type="email"
                  autoComplete="email"
                  className={`w-full border rounded-xl px-4 py-3 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary transition-colors ${errors.email ? "border-secondary" : "border-gray-300"}`}
                  placeholder="name@example.com"
                  value={field.value ?? ""}
                />
              )}
            />
            {errors.email && (
              <span className="text-xs text-secondary">
                {errors.email.message}
              </span>
            )}
            <p className="text-xs text-gray-500">
              Use this same email when you complete registration after acceptance.
            </p>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm text-gray-700 font-medium">
              Phone Number
            </label>
            <Controller
              control={control}
              name="phoneNumber"
              render={({ field }) => (
                <div
                  className={`w-full flex items-center border rounded-xl px-4 py-2.5 bg-white transition-all ${
                    errors.phoneNumber
                      ? "border-secondary"
                      : "border-gray-300 focus-within:ring-2 focus-within:ring-primary focus-within:border-primary"
                  }`}
                >
                  <PhoneInput
                    international
                    className="w-full flex items-center"
                    defaultCountry="ZW"
                    value={field.value || ""}
                    onChange={(value) => field.onChange(value || "")}
                  />
                </div>
              )}
            />
            {errors.phoneNumber && (
              <p className="text-xs text-secondary">
                {errors.phoneNumber.message}
              </p>
            )}
          </div>

          <div className="flex gap-4">
            <div className="flex flex-col gap-1 flex-1">
              <label className="text-sm font-medium text-gray-700">
                City of Residence
              </label>
              <Controller
                control={control}
                name="city"
                render={({ field }) => (
                  <input
                    {...field}
                    className={`w-full border rounded-xl px-4 py-3 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary transition-colors ${errors.city ? "border-secondary" : "border-gray-300"}`}
                    placeholder="e.g. Harare"
                    value={field.value ?? ""}
                  />
                )}
              />
              {errors.city && (
                <span className="text-xs text-secondary">
                  {errors.city.message}
                </span>
              )}
            </div>
            <div className="flex flex-col gap-1 flex-1">
              <label className="text-sm font-medium text-gray-700">
                City of Birth
              </label>
              <Controller
                control={control}
                name="birthCity"
                render={({ field }) => (
                  <input
                    {...field}
                    className={`w-full border rounded-xl px-4 py-3 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary transition-colors ${errors.birthCity ? "border-secondary" : "border-gray-300"}`}
                    placeholder="e.g. Bulawayo"
                    value={field.value ?? ""}
                  />
                )}
              />
              {errors.birthCity && (
                <span className="text-xs text-secondary">
                  {errors.birthCity.message}
                </span>
              )}
            </div>
          </div>

          {selectedCourse &&
            selectedCourse.requiredDocuments &&
            selectedCourse.requiredDocuments.length > 0 && (
              <div className="space-y-3 rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-gray-800">
                    Required Documents &amp; Academic Results
                  </h3>
                  <span className="text-xs text-gray-500">PDF or image files</span>
                </div>
                <div className="space-y-3">
                  {selectedCourse.requiredDocuments.map((req) => {
                    const files = docFiles[req.key] ?? [];
                    const canAddMore = files.length < req.maxFiles;
                    return (
                      <div
                        key={req.key}
                        className="rounded-xl border border-gray-200 bg-white p-3.5 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-gray-900">
                              {req.label}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                req.required
                                  ? "bg-red-50 text-red-700"
                                  : "bg-gray-100 text-gray-600"
                              }`}
                            >
                              {req.required ? "Required" : "Optional"}
                            </span>
                          </div>
                          <span className="text-xs text-gray-500">
                            Max {req.maxFiles} file{req.maxFiles === 1 ? "" : "s"} (
                            {files.length}/{req.maxFiles})
                          </span>
                        </div>

                        {files.length > 0 && (
                          <ul className="space-y-1.5">
                            {files.map((file, idx) => (
                              <li
                                key={`${file.name}-${idx}`}
                                className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 bg-gray-50 px-3 py-1.5 text-xs"
                              >
                                <span className="flex min-w-0 items-center gap-2 text-gray-700">
                                  <FileText size={14} className="shrink-0 text-primary" />
                                  <span className="truncate font-medium">{file.name}</span>
                                  <span className="shrink-0 text-gray-400">
                                    ({Math.max(1, Math.round(file.size / 1024))} KB)
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFile(req.key, idx)}
                                  className="rounded p-0.5 text-gray-400 hover:bg-gray-200 hover:text-gray-700"
                                  aria-label={`Remove ${file.name}`}
                                >
                                  <X size={14} />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}

                        {canAddMore && (
                          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 py-2 text-xs font-semibold text-gray-600 transition hover:border-primary hover:bg-primary/5 hover:text-primary">
                            <Upload size={14} />
                            <span>
                              {files.length === 0
                                ? `Upload ${req.label}`
                                : `Add another file (${req.maxFiles - files.length} remaining)`}
                            </span>
                            <input
                              type="file"
                              accept=".pdf,image/*"
                              multiple={req.maxFiles > 1}
                              className="sr-only"
                              onChange={(e) => {
                                handleAddFiles(req.key, req.maxFiles, e.target.files);
                                e.target.value = "";
                              }}
                            />
                          </label>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          <button
            className="mt-4 py-3 px-6 rounded-xl font-bold text-white bg-primary shadow-lg hover:bg-primary/90 disabled:opacity-50 transition-colors"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? "Submitting..." : "Submit Application"}
          </button>
        </form>
      </div>

      {showSuccessDialog && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl flex flex-col items-center text-center animate-in fade-in duration-300">
            <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6">
              <CheckCircle2 size={32} />
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">
              Application Submitted!
            </h3>
            <p className="text-gray-500 mb-8">
              Your enrollment application has been successfully submitted. You
              can now check your application status.
            </p>
            <button
              className="w-full py-3 px-6 rounded-xl font-bold text-white bg-primary shadow-lg hover:bg-primary/90 transition-colors"
              onClick={() => router.push("/status")}
            >
              Check Status
            </button>
          </div>
        </div>
      )}
    </>
  );
};
