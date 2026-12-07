"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Brain, Heart, Smile, Sparkles, ShieldCheck, Video, MapPin, ArrowRight, ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

import {
  CalendarApiError,
  getPublicSlots,
  submitLandingLead,
  type PublicSlotsResponse,
} from "@/lib/calendar-api";
import {
  formatRupees,
  getTherapyService,
  oneOnOneSupervision,
} from "@/lib/therapy-pricing";

const services = [
  { id: "individual", title: "Individual Therapy", desc: "One-on-one session for personal growth & healing.", icon: Brain },
  { id: "couples", title: "Couples Therapy", desc: "Strengthening communication and relationship bonds.", icon: Heart },
  { id: "family", title: "Family Therapy", desc: "Navigating unhelpful patterns & family dynamics.", icon: Smile },
  { id: "supervision", title: "One-on-one Supervision", desc: "Enhancing clinical skills for therapists.", icon: Sparkles },
];

const formats = [
  { id: "online", title: "Online Video Consultation", desc: "Secure Google Meet link sent via email.", icon: Video },
  { id: "in-person", title: "In-Person Consultation", desc: "At Saraswati Clinic, Sector 46, Noida.", icon: MapPin },
];

function formatSlotTime(dateTime: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(new Date(dateTime));
}

function bookingErrorMessage(error: unknown, fallback: string) {
  if (error instanceof CalendarApiError) {
    if (error.status === 401) {
      return "Admin sign-in is required.";
    }

    if (error.detail !== undefined && error.message) {
      return error.message;
    }

    switch (error.status) {
      case 401:
        return "Admin sign-in is required.";
      case 404:
        return "The organization or requested booking could not be found.";
      case 409:
        return "This slot is no longer available. Please choose another time.";
      case 422:
        return "Please check the booking details and try again.";
      case 502:
        return "Calendar availability is temporarily unavailable. Please try again.";
      default:
        return fallback;
    }
  }

  return error instanceof Error ? error.message : fallback;
}

export default function BookingForm({ initialService }: { initialService?: string }) {
  const selectedInitialService = services.find((service) => service.id === initialService)?.id ?? "";
  const [step, setStep] = React.useState(selectedInitialService ? 2 : 1);
  const isSubmittingRef = React.useRef(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formData, setFormData] = React.useState({
    service: selectedInitialService,
    format: "",
    date: "",
    time: "",
    name: "",
    email: "",
    phone: "",
    goals: "",
  });
  const [availableDates, setAvailableDates] = React.useState<
    { id: string; label: string; isWeekend: boolean }[]
  >([]);
  const [slotsRevision, setSlotsRevision] = React.useState(0);
  const [slotResult, setSlotResult] = React.useState<{
    date: string;
    revision: number;
    data?: PublicSlotsResponse;
    error?: string;
  } | null>(null);
  const [formErrors, setFormErrors] = React.useState<Record<string, string>>({});
  const [submitError, setSubmitError] = React.useState("");
  const [requestReceived, setRequestReceived] = React.useState(false);
  const selectedTherapy = getTherapyService(formData.service);
  const isSupervision = formData.service === "supervision";
  const selectedDuration =
    selectedTherapy?.duration ??
    (isSupervision ? oneOnOneSupervision.duration : undefined);
  const selectedFormatPrice =
    formData.format === "online"
      ? selectedTherapy?.onlinePrice ??
        (isSupervision ? oneOnOneSupervision.onlinePrice : undefined)
      : formData.format === "in-person"
        ? selectedTherapy?.inPersonPrice
        : undefined;
  const availableFormats = isSupervision
    ? formats.filter((format) => format.id === "online")
    : formats;
  const hasCurrentSlotResult =
    slotResult?.date === formData.date && slotResult.revision === slotsRevision;
  const slotsForSelectedDate = hasCurrentSlotResult ? slotResult.data : undefined;
  const slotsError = hasCurrentSlotResult ? slotResult.error : undefined;
  const isLoadingSlots = Boolean(formData.date) && !hasCurrentSlotResult;
  const selectedSlot = slotsForSelectedDate?.slots.find(
    (slot) => slot.start_time === formData.time
  );

  React.useEffect(() => {
    const datesList = [];
    const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    
    for (let i = 1; i <= 30; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const dayName = daysOfWeek[d.getDay()];
      const monthName = months[d.getMonth()];
      const dayNum = d.getDate();
      
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const dateStr = String(dayNum).padStart(2, "0");
      const id = `${year}-${month}-${dateStr}`;
      
      datesList.push({
        id,
        label: `${dayName}, ${monthName} ${dayNum}`,
        isWeekend: d.getDay() === 0 || d.getDay() === 6
      });
    }
    setAvailableDates(datesList);
  }, []);

  React.useEffect(() => {
    if (!formData.date) {
      return;
    }
    const date = formData.date;
    const revision = slotsRevision;
    let active = true;

    getPublicSlots(date)
      .then((data) => {
        if (active) {
          setSlotResult({ date, revision, data });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setSlotResult({
            date,
            revision,
            error: bookingErrorMessage(error, "Unable to load available slots."),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [formData.date, slotsRevision]);

  React.useEffect(() => {
    if (!formData.date || requestReceived) {
      return;
    }

    const refreshSlots = () => {
      setSlotsRevision((revision) => revision + 1);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshSlots();
      }
    };
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        refreshSlots();
      }
    };
    const intervalId = window.setInterval(refreshSlots, 30_000);

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [formData.date, requestReceived]);

  const [currentMonth, setCurrentMonth] = React.useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = React.useState(new Date().getFullYear());

  const getDaysInMonth = (month: number, year: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (month: number, year: number) => {
    return new Date(year, month, 1).getDay();
  };

  const calendarDays = React.useMemo(() => {
    const totalDays = getDaysInMonth(currentMonth, currentYear);
    const firstDayIndex = getFirstDayOfMonth(currentMonth, currentYear);
    
    const days = [];
    
    // Previous month padding days
    const prevMonthIdx = currentMonth === 0 ? 11 : currentMonth - 1;
    const prevMonthYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    const prevMonthDaysCount = getDaysInMonth(prevMonthIdx, prevMonthYear);
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = prevMonthDaysCount - i;
      const mStr = String(prevMonthIdx + 1).padStart(2, "0");
      const dStr = String(d).padStart(2, "0");
      days.push({
        dayNum: d,
        dateStr: `${prevMonthYear}-${mStr}-${dStr}`,
        isCurrentMonth: false,
      });
    }
    
    // Current month days
    for (let d = 1; d <= totalDays; d++) {
      const mStr = String(currentMonth + 1).padStart(2, "0");
      const dStr = String(d).padStart(2, "0");
      days.push({
        dayNum: d,
        dateStr: `${currentYear}-${mStr}-${dStr}`,
        isCurrentMonth: true,
      });
    }
    
    return days;
  }, [currentMonth, currentYear]);

  const isDateSelectable = React.useCallback(
    (dateStr: string) => availableDates.some((date) => date.id === dateStr),
    [availableDates]
  );

  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((prev) => prev - 1);
    } else {
      setCurrentMonth((prev) => prev - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((prev) => prev + 1);
    } else {
      setCurrentMonth((prev) => prev + 1);
    }
  };

  const nextStep = () => {
    if (step === 1 && !formData.service) {
      alert("Please select a focus area.");
      return;
    }
    if (step === 2 && !formData.format) {
      alert("Please select a connection format.");
      return;
    }
    if (step === 3) {
      if (!formData.date) {
        alert("Please select a date.");
        return;
      }
      if (!formData.time) {
        alert("Please select a time.");
        return;
      }
      if (isLoadingSlots) {
        setSubmitError("Please wait while the latest slots load.");
        return;
      }
      if (!selectedSlot || selectedSlot.status !== "available") {
        setSubmitError("This slot is no longer available. Please choose another time.");
        setSlotsRevision((revision) => revision + 1);
        return;
      }
      setSubmitError("");
    }
    if (step === 4) {
      const errors: Record<string, string> = {};
      if (!formData.name.trim()) errors.name = "Full Name is required.";
      if (!formData.email.trim() || !/\S+@\S+\.\S+/.test(formData.email))
        errors.email = "A valid Email Address is required.";
      if (!formData.phone.trim()) errors.phone = "Phone Number is required.";
      
      if (Object.keys(errors).length > 0) {
        setFormErrors(errors);
        return;
      }
      setFormErrors({});
    }
    setStep((prev) => Math.min(prev + 1, 5));
  };

  const prevStep = () => {
    setStep((prev) => Math.max(prev - 1, 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isSubmittingRef.current) {
      return;
    }

    if (!selectedSlot || selectedSlot.status !== "available") {
      setSubmitError("This slot is no longer available. Please choose another time.");
      setSlotsRevision((revision) => revision + 1);
      setStep(3);
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError("");

    try {
      await submitLandingLead({
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        notes: [
          `Service: ${services.find((service) => service.id === formData.service)?.title ?? formData.service}`,
          `Format: ${formats.find((format) => format.id === formData.format)?.title ?? formData.format}`,
          `Date: ${formData.date}`,
          `Time: ${formatSlotTime(
            selectedSlot.start_time,
            slotsForSelectedDate?.timezone ?? "Asia/Kolkata"
          )} (${slotsForSelectedDate?.timezone ?? "Asia/Kolkata"})`,
          ...(formData.goals.trim() ? [`Message: ${formData.goals.trim()}`] : []),
        ].join("\n"),
        requested_slot: {
          start_time: selectedSlot.start_time,
          end_time: selectedSlot.end_time,
        },
      });
      setRequestReceived(true);
      setSlotsRevision((revision) => revision + 1);
    } catch (error) {
      setSubmitError(
        bookingErrorMessage(error, "Unable to submit your request. Please try again.")
      );
      if (error instanceof CalendarApiError && error.status === 409) {
        setSlotsRevision((revision) => revision + 1);
        setStep(3);
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const progressPercent = Math.round((step / 5) * 100);

  return (
    <div className="relative min-h-screen bg-neutral-bg pt-4 pb-24">
      {/* Background Decor Blobs */}
      <div className="blob-container">
        <div className="blob bg-surface-blue w-[500px] h-[500px] -left-20 top-10" />
        <div className="blob bg-surface-peach w-[450px] h-[450px] -right-20 top-[40%]" />
      </div>

      <div className="relative z-10 mx-auto max-w-3xl px-6">
        {/* Header Title */}
        <div className="text-center mb-12 space-y-4">
          <h1 className="text-3xl md:text-4xl font-display text-text-navy max-w-2xl mx-auto leading-tight">
            As you begin your mental well-being journey, I will be here for you through every step
          </h1>
          <p className="text-sm text-text-charcoal/70 max-w-xl mx-auto italic font-medium">
            *If this will be your first session then before making a session booking, please contact me either on the given whatsapp number or email given on the &apos;contact me&apos; tab.
          </p>
        </div>

        {/* Stepper Card */}
        <div className="bg-surface-pearl rounded-[2.5rem] p-8 md:p-12 border border-primary/5 shadow-soft-blue relative overflow-hidden">
          {/* Progress bar */}
          <div className="mb-10">
            <div className="flex justify-between items-center text-xs font-semibold uppercase tracking-wider text-primary mb-3">
              <span>Step {step} of 5</span>
              <span>{progressPercent}% Complete</span>
            </div>
            <div className="h-1.5 w-full bg-surface rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {requestReceived ? (
            <div
              role="status"
              className="rounded-3xl border border-primary/10 bg-surface-pearl p-8 text-center text-lg font-semibold text-text-navy"
            >
              Request received. We’ll send a calendar invitation once your session is confirmed.
            </div>
          ) : (
          <form onSubmit={handleSubmit} className="min-h-[300px] flex flex-col justify-between">
            {submitError && (
              <p
                role="alert"
                className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
              >
                {submitError}
              </p>
            )}
            <div>
              <AnimatePresence mode="wait">
                {step === 1 && (
                  <motion.div
                    key="step1"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="space-y-6"
                  >
                    <h2 className="text-2xl font-display text-text-navy">Which session are you looking for?</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {services.map((item) => {
                        const IconComp = item.icon;
                        const pricing = getTherapyService(item.id);
                        const duration =
                          pricing?.duration ??
                          (item.id === "supervision"
                            ? oneOnOneSupervision.duration
                            : undefined);
                        return (
                          <div
                            key={item.id}
                            onClick={() =>
                              setFormData((current) => ({
                                ...current,
                                service: item.id,
                                format:
                                  current.service === item.id
                                    ? current.format
                                    : "",
                              }))
                            }
                            role="button"
                            tabIndex={0}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                setFormData((current) => ({
                                  ...current,
                                  service: item.id,
                                  format:
                                    current.service === item.id
                                      ? current.format
                                      : "",
                                }));
                              }
                            }}
                            className={`p-6 rounded-2xl border-2 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                              formData.service === item.id
                                ? "border-primary bg-primary-container/30"
                                : "border-primary/10 bg-surface-peach/50 hover:border-primary/50"
                            }`}
                          >
                            <IconComp className="w-6 h-6 text-primary mb-3" />
                            <h4 className="font-semibold text-text-navy text-base mb-1">{item.title}</h4>
                            <p className="text-xs text-text-charcoal/70">{item.desc}</p>
                            {pricing ? (
                              <div className="mt-3 border-t border-primary/10 pt-3 text-xs text-text-charcoal/75">
                                <p>Duration: {duration}</p>
                                <p className="mt-1">
                                  Online {formatRupees(pricing.onlinePrice)} · In-person{" "}
                                  {formatRupees(pricing.inPersonPrice)}
                                </p>
                              </div>
                            ) : item.id === "supervision" ? (
                              <div className="mt-3 border-t border-primary/10 pt-3 text-xs text-text-charcoal/75">
                                <p>Duration: {duration}</p>
                                <p className="mt-1">
                                  Online {formatRupees(oneOnOneSupervision.onlinePrice)}
                                </p>
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}

                {step === 2 && (
                  <motion.div
                    key="step2"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="space-y-6"
                  >
                    <h2 className="text-2xl font-display text-text-navy">How would you like to Connect?</h2>
                    <div className="space-y-4">
                      {availableFormats.map((item) => {
                        const IconComp = item.icon;
                        const pricing = selectedTherapy;
                        const price =
                          item.id === "online"
                            ? pricing?.onlinePrice ??
                              (isSupervision
                                ? oneOnOneSupervision.onlinePrice
                                : undefined)
                            : pricing?.inPersonPrice;
                        return (
                          <div
                            key={item.id}
                            onClick={() => setFormData((current) => ({ ...current, format: item.id }))}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                setFormData((current) => ({ ...current, format: item.id }));
                              }
                            }}
                            className={`p-6 rounded-2xl border-2 cursor-pointer flex items-center gap-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                              formData.format === item.id
                                ? "border-primary bg-surface-peach"
                                : "border-primary/10 bg-surface-peach/50 hover:border-primary/50"
                            }`}
                          >
                            <div className="w-10 h-10 rounded-xl bg-primary-light/50 flex items-center justify-center shrink-0">
                              <IconComp className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                              <h4 className="font-semibold text-text-navy text-base">{item.title}</h4>
                              <p className="text-xs text-text-charcoal/70 mt-0.5">{item.desc}</p>
                              {price !== undefined && selectedDuration && (
                                <p className="mt-2 text-sm font-semibold text-text-navy">
                                  {formatRupees(price)} · {selectedDuration}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}

                {step === 3 && (
                  <motion.div
                    key="step3"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="space-y-6"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
                      {/* Left: Calendar Widget */}
                      <div className="md:col-span-7 space-y-4">
                        <div className="flex items-center justify-between mb-2">
                          <h2 className="text-xl font-display text-text-navy">Select a date</h2>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={prevMonth}
                              className="p-2 rounded-lg border border-primary/10 bg-surface-pearl hover:bg-primary-light/45 transition-colors cursor-pointer text-text-navy flex items-center justify-center"
                              aria-label="Previous month"
                            >
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                            <span className="text-sm font-semibold text-text-navy min-w-[120px] text-center">
                              {["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][currentMonth]} {currentYear}
                            </span>
                            <button
                              type="button"
                              onClick={nextMonth}
                              className="p-2 rounded-lg border border-primary/10 bg-surface-pearl hover:bg-primary-light/45 transition-colors cursor-pointer text-text-navy flex items-center justify-center"
                              aria-label="Next month"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="bg-surface-pearl border border-primary/5 rounded-3xl p-5 shadow-sm space-y-4">
                          {/* Weekdays header */}
                          <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-primary uppercase tracking-wider">
                            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map(day => (
                              <div key={day} className="py-1">{day}</div>
                            ))}
                          </div>

                          {/* Days grid */}
                          <div className="grid grid-cols-7 gap-2 text-center text-sm">
                            {calendarDays.map((d, index) => {
                              const selectable = d.isCurrentMonth && isDateSelectable(d.dateStr);
                              const isSelected = formData.date === d.dateStr;
                              
                              return (
                                <button
                                  key={index}
                                  type="button"
                                  disabled={!selectable}
                                  onClick={() => setFormData({ ...formData, date: d.dateStr, time: "" })}
                                  className={`py-2.5 rounded-xl font-semibold transition-all flex items-center justify-center relative ${
                                    !d.isCurrentMonth
                                      ? "text-text-charcoal/20 cursor-default font-normal"
                                      : !selectable
                                      ? "text-text-charcoal/30 cursor-not-allowed font-normal hover:bg-transparent"
                                      : isSelected
                                      ? "bg-primary text-white shadow-md shadow-primary/20 scale-105"
                                      : "bg-primary-light/30 text-text-navy hover:bg-primary-light/60 hover:scale-105"
                                  }`}
                                >
                                  {d.dayNum}
                                  {selectable && !isSelected && (
                                    <span className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-primary" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Right: Time Selection */}
                      <div className="md:col-span-5 space-y-4">
                        <h2 className="text-xl font-display text-text-navy">Available slots</h2>
                        {slotsForSelectedDate && (
                          <p className="text-xs text-text-charcoal/60">
                            Times shown in {slotsForSelectedDate.timezone}
                          </p>
                        )}
                        {formData.date ? (
                          isLoadingSlots ? (
                            <p className="text-sm text-text-charcoal/70 bg-surface-pearl border border-primary/5 rounded-2xl p-5 text-center">
                              Loading available slots...
                            </p>
                          ) : slotsError ? (
                            <div
                              role="alert"
                              className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-center text-sm text-red-800"
                            >
                              <p>{slotsError}</p>
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={() =>
                                  setSlotsRevision((revision) => revision + 1)
                                }
                              >
                                Retry
                              </Button>
                            </div>
                          ) : slotsForSelectedDate &&
                            slotsForSelectedDate.slots.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[360px] overflow-y-auto pr-1">
                              {slotsForSelectedDate.slots.map((slot) => {
                                const canSelect = slot.status === "available";
                                const statusLabel =
                                  slot.status === "booked"
                                    ? "Booked"
                                    : slot.status === "pending"
                                      ? "Pending"
                                      : slot.status === "unavailable"
                                        ? "Unavailable"
                                        : "";

                                return (
                                  <button
                                    key={slot.start_time}
                                    type="button"
                                    disabled={!canSelect}
                                    aria-pressed={formData.time === slot.start_time}
                                    onClick={() => {
                                      setFormData((current) => ({
                                        ...current,
                                        time: slot.start_time,
                                      }));
                                      setSubmitError("");
                                    }}
                                    className={`p-3 rounded-xl border-2 text-center font-medium transition-all w-full ${
                                      !canSelect
                                        ? "border-neutral-200 bg-neutral-100 text-neutral-400 cursor-not-allowed opacity-60"
                                        : formData.time === slot.start_time
                                          ? "border-primary bg-primary text-white cursor-pointer"
                                          : "border-primary/10 bg-primary-light/30 hover:bg-primary-light/60 hover:border-primary/50 text-text-charcoal cursor-pointer"
                                    }`}
                                  >
                                    {formatSlotTime(
                                      slot.start_time,
                                      slotsForSelectedDate.timezone
                                    )}
                                    {statusLabel && (
                                      <span className="block text-[10px]">
                                        ({statusLabel})
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-sm text-text-charcoal/70 bg-surface-pearl border border-primary/5 rounded-2xl p-5 text-center">
                              {!slotsForSelectedDate?.schedule_configured
                                ? "No schedule is configured for this date."
                                : !slotsForSelectedDate.calendar_connected
                                  ? "Calendar availability is temporarily unavailable."
                                  : "No slots available for this date."}
                            </p>
                          )
                        ) : (
                          <div className="bg-surface-pearl border border-primary/5 rounded-2xl p-8 text-center text-text-charcoal/50 italic">
                            Please select a date on the calendar first to see available slots.
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}

                {step === 4 && (
                  <motion.div
                    key="step4"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="space-y-6"
                  >
                    <h2 className="text-2xl font-display text-text-navy">Please complete the following details</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-primary uppercase tracking-wider">Full Name</label>
                        <input
                          type="text"
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          placeholder="Jane Doe"
                          className="w-full bg-surface border border-primary/10 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-primary/20 text-sm text-text-navy"
                        />
                        {formErrors.name && <p className="text-xs text-error">{formErrors.name}</p>}
                      </div>
                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-primary uppercase tracking-wider">Email Address</label>
                        <input
                          type="email"
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          placeholder="jane@example.com"
                          className="w-full bg-surface border border-primary/10 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-primary/20 text-sm text-text-navy"
                        />
                        {formErrors.email && <p className="text-xs text-error">{formErrors.email}</p>}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-primary uppercase tracking-wider">Phone Number</label>
                        <input
                          type="tel"
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          placeholder="+44 7000 000000"
                          className="w-full bg-surface border border-primary/10 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-primary/20 text-sm text-text-navy"
                        />
                        {formErrors.phone && <p className="text-xs text-error">{formErrors.phone}</p>}
                      </div>
                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-primary uppercase tracking-wider">Pronouns (Optional)</label>
                        <input
                          type="text"
                          placeholder="she/her, they/them"
                          className="w-full bg-surface border border-primary/10 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-primary/20 text-sm text-text-navy"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-primary uppercase tracking-wider">What are your support goals?</label>
                      <textarea
                        value={formData.goals}
                        onChange={(e) => setFormData({ ...formData, goals: e.target.value })}
                        placeholder="Tell me a little bit about what you'd like to achieve..."
                        rows={4}
                        className="w-full bg-surface border border-primary/10 rounded-2xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-primary/20 text-sm text-text-navy"
                      />
                    </div>
                  </motion.div>
                )}

                {step === 5 && (
                  <motion.div
                    key="step5"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="space-y-6"
                  >
                    <h2 className="text-2xl font-display text-text-navy">Review your session</h2>
                    <div className="bg-primary-container/20 rounded-3xl p-8 border border-primary/10 space-y-4">
                      <div className="flex justify-between border-b border-primary/10 pb-3">
                        <span className="text-xs font-semibold text-primary uppercase tracking-wider">Service Focus</span>
                        <span className="text-sm font-semibold text-text-navy">
                          {services.find((service) => service.id === formData.service)?.title ?? formData.service}
                        </span>
                      </div>
                      <div className="flex justify-between border-b border-primary/10 pb-3">
                        <span className="text-xs font-semibold text-primary uppercase tracking-wider">Format</span>
                        <span className="text-sm font-semibold text-text-navy">
                          {formats.find((format) => format.id === formData.format)?.title ?? formData.format}
                        </span>
                      </div>
                      {selectedDuration && selectedFormatPrice !== undefined && (
                        <div className="flex justify-between border-b border-primary/10 pb-3">
                          <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                            Duration & Fee
                          </span>
                          <span className="text-sm font-semibold text-text-navy">
                            {selectedDuration} · {formatRupees(selectedFormatPrice)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between border-b border-primary/10 pb-3">
                        <span className="text-xs font-semibold text-primary uppercase tracking-wider">Date & Time</span>
                        <span className="text-sm font-semibold text-text-navy">
                          {formData.date} at{" "}
                          {formatSlotTime(
                            formData.time,
                            slotsForSelectedDate?.timezone ?? "Asia/Kolkata"
                          )}
                          {slotsForSelectedDate?.timezone
                            ? ` (${slotsForSelectedDate.timezone})`
                            : ""}
                        </span>
                      </div>
                      <div className="flex justify-between border-b border-primary/10 pb-3">
                        <span className="text-xs font-semibold text-primary uppercase tracking-wider">Full Name</span>
                        <span className="text-sm font-semibold text-text-navy">{formData.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-xs font-semibold text-primary uppercase tracking-wider">Email Address</span>
                        <span className="text-sm font-semibold text-text-navy">{formData.email}</span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Stepper Actions Buttons */}
            <div className="flex items-center justify-between mt-12 border-t border-primary/10 pt-6">
              {step > 1 ? (
                <Button variant="secondary" type="button" onClick={prevStep} className="flex items-center gap-2">
                  <ArrowLeft className="w-4 h-4" /> Back
                </Button>
              ) : (
                <div />
              )}

              {step < 5 ? (
                <Button variant="primary" type="button" onClick={nextStep} className="flex items-center gap-2">
                  Continue <ArrowRight className="w-4 h-4" />
                </Button>
              ) : (
                <Button variant="cta" type="submit" disabled={isSubmitting} className="flex items-center gap-2">
                  {isSubmitting ? "Saving..." : "Confirm Booking"} <ShieldCheck className="w-5 h-5" />
                </Button>
              )}
            </div>
          </form>
          )}
        </div>
      </div>
    </div>
  );
}
