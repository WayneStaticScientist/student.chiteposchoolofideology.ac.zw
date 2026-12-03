"use client";

import React, { useEffect, useState } from "react";
import { Award, BookOpen, Calendar, Eye, Loader2, MapPin, Printer } from "lucide-react";
import Link from "next/link";

import {
  StudentCertificateModal,
  StudentCertificatePreview,
} from "@/components/certificates/StudentCertificateModal";
import { getMyCertificates, type StudentCertificate } from "@/services/api";

export default function StudentCertificatesPage() {
  const [certificates, setCertificates] = useState<StudentCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeCert, setActiveCert] = useState<StudentCertificate | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await getMyCertificates();
        setCertificates(res.data ?? []);
      } catch {
        setError("Failed to load your certificates.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-slate-50">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="print:hidden">
        <div className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-6 py-8 lg:px-10">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Credentials
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-800">
              My Certificates
            </h1>
            <p className="mt-2 max-w-2xl text-slate-500">
              Official certificates awarded when you complete and are certified in a course.
            </p>
          </div>
        </div>

        <div className="mx-auto max-w-7xl space-y-6 px-6 py-8 lg:px-10">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {certificates.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <Award className="mx-auto mb-4 text-slate-300" size={44} />
              <h2 className="text-lg font-bold text-slate-700">
                No certificates issued yet
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
                Once Administration certifies your completion of a course, your
                official certificate will appear here for viewing and printing.
              </p>
              <Link
                href="/courses"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white hover:bg-primary/90"
              >
                <BookOpen size={16} />
                View my modules
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {certificates.map((cert) => (
                <div
                  key={cert._id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-6 py-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {cert.courseCode && (
                          <span className="rounded-md bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold uppercase text-primary">
                            {cert.courseCode}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                          <Award size={12} />
                          Certified
                        </span>
                      </div>
                      <h2 className="mt-2 text-lg font-bold text-slate-900">
                        {cert.courseName || cert.courseTitle}
                      </h2>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">
                        {cert.certificateId} · {cert.certificateType}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveCert(cert)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-white hover:bg-primary/90"
                      >
                        <Eye size={14} />
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCert(cert);
                          setTimeout(() => window.print(), 150);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-primary/40 hover:text-primary"
                      >
                        <Printer size={14} />
                        Print
                      </button>
                    </div>
                  </div>

                  <div className="bg-slate-50 p-4">
                    <StudentCertificatePreview certificate={cert} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-3.5 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar size={13} className="text-slate-400" />
                      Issued{" "}
                      {new Date(cert.issueDate).toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin size={13} className="text-slate-400" />
                      {cert.heldAt || "Harare Campus"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <StudentCertificateModal
        certificate={activeCert}
        onClose={() => setActiveCert(null)}
      />
    </div>
  );
}
