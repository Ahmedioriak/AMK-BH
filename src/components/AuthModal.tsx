/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { X, Lock, LogIn, AlertCircle, CheckCircle2, ShieldCheck, GraduationCap, Zap, RefreshCw, UserCheck, Sparkles, Mail, Check, ArrowLeft, UserPlus, Globe, KeyRound, Eye, EyeOff } from "lucide-react";
import { registerWithEmailAndPassword, loginWithEmailAndPassword, signInWithGoogle, signInWithDirectEmail, sendVerificationCodeToEmail, verifyEmailCode, attachPasswordToUserAccount, quickLogin } from "../firebase";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (user?: any) => void;
  isMandatory?: boolean;
}

export default function AuthModal({ isOpen, onClose, onSuccess, isMandatory = false }: AuthModalProps) {
  const [authMode, setAuthMode] = useState<"google" | "email">("google");
  const [showAdminForm, setShowAdminForm] = useState(false);
  
  // Email & Password Form States
  const [isRegistering, setIsRegistering] = useState(false);
  const [emailName, setEmailName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userPassword, setUserPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // 6-Digit Verification Code States
  const [requireVerificationCode, setRequireVerificationCode] = useState(false);
  const [codeDigits, setCodeDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [sentCodePreview, setSentCodePreview] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState<number>(0);
  const [pendingUser, setPendingUser] = useState<any>(null);

  // Admin Login Form States
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");

  // Google 3 Verification Step States (1: Popup, 2: Account Select, 3: Direct Email Match)
  const [verificationStep, setVerificationStep] = useState<1 | 2 | 3 | null>(null);
  const [stepMessage, setStepMessage] = useState<string | null>(null);
  const [step3Email, setStep3Email] = useState("");
  const [step3SetPasswordMode, setStep3SetPasswordMode] = useState(false);
  const [step3Password, setStep3Password] = useState("");
  const [step3ConfirmPassword, setStep3ConfirmPassword] = useState("");
  const [showStep3Password, setShowStep3Password] = useState(false);
  const [showStep3ConfirmPassword, setShowStep3ConfirmPassword] = useState(false);

  // Common UI states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let interval: any = null;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [resendTimer]);

  if (!isOpen) return null;

  // Digit Input Handlers
  const handleDigitChange = (index: number, value: string) => {
    if (value.length > 1) value = value.slice(-1);
    if (!/^\d*$/.test(value)) return;
    const newDigits = [...codeDigits];
    newDigits[index] = value;
    setCodeDigits(newDigits);

    if (value && index < 5) {
      const nextInput = document.getElementById(`digit-box-${index + 1}`);
      if (nextInput) nextInput.focus();
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !codeDigits[index] && index > 0) {
      const prevInput = document.getElementById(`digit-box-${index - 1}`);
      if (prevInput) prevInput.focus();
    }
  };

  const handleDigitPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").trim();
    if (/^\d{6}$/.test(pasted)) {
      setCodeDigits(pasted.split(""));
    } else if (/^\d{5}$/.test(pasted)) {
      setCodeDigits([...pasted.split(""), ""]);
    }
  };

  // Trigger sending verification code to email
  const triggerSendCode = async (targetEmail: string) => {
    setError(null);
    setSuccess(null);
    const res = await sendVerificationCodeToEmail(targetEmail);
    setSentCodePreview(res.code);
    setSuccess(`تم إرسال كود دخول مكون من 6 أرقام إلى إيميلك الجيميل (${targetEmail}) - صالح لمدة 5 دقائق.`);
    setRequireVerificationCode(true);
    setResendTimer(60);
  };

  // Handle Google Sign-In (Supports multi-server & new deployment domains)
  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);
    setVerificationStep(1);
    setStepMessage("محاولة التحقق 1: جارٍ التحقق التلقائي عبر نافذة Google...");

    try {
      const u = await signInWithGoogle((step, msg) => {
        setVerificationStep(step);
        setStepMessage(msg);
      });
      if (onSuccess) onSuccess(u);
      onClose();
    } catch (e: any) {
      console.warn("Google sign in pipeline message:", e);
      if (e?.message === "VERIFICATION_STEP_3_REQUIRED") {
        setVerificationStep(3);
        setStepMessage("جارٍ التحقق 3: أدخل بريد Google الإلكتروني للتعرف على حسابك واسترجاع مستواك وXP فوراً.");
      } else {
        setError(e.message || "فشل تسجيل الدخول عبر Google. يمكنك استخدام التحقق الثالث المباشر أدناه.");
        setVerificationStep(null);
      }
    } finally {
      setLoading(false);
    }
  };

  // Quick Mock Google Login Handler with 1s Validation Loading, Success/Failure Handling & Auto-redirect
  const handleQuickMockLogin = async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      // 1. Simulate 1-second connection & validation delay
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // 2. Perform quick mock login
      const u = await quickLogin("test.user@gmail.com", "مستخدم تجريبي");

      // 3. Show success message before redirecting to home page
      setSuccess("تم تسجيل الدخول بنجاح! مرحباً بك (test.user@gmail.com). جاري التوجيه للصفحة الرئيسية...");

      await new Promise((resolve) => setTimeout(resolve, 800));

      if (onSuccess) onSuccess(u);
      onClose();
    } catch (err: any) {
      setError("فشل تسجيل الدخول، يرجى المحاولة مرة أخرى.");
    } finally {
      setLoading(false);
    }
  };

  // Handle Email & Password Login / Register with Double Password & Eye Toggle Matching Validation
  const handleEmailPasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = userEmail.trim().toLowerCase();

    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("يرجى إدخال بريد إلكتروني صحيح.");
      return;
    }

    if (isRegistering && !emailName.trim()) {
      setError("يرجى إدخال الاسم الكامل لإنشاء الحساب.");
      return;
    }

    if (!userPassword.trim() || userPassword.length < 6) {
      setError("كلمة المرور يجب أن تتكون من 6 خانات على الأقل.");
      return;
    }

    if (isRegistering && userPassword !== confirmPassword) {
      setError("كلمتا المرور غير متطابقتين! يرجى التأكد من كتابة نفس كلمة المرور مرتين بشكل متطابق.");
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      let u: any;
      if (isRegistering) {
        u = await registerWithEmailAndPassword(emailName.trim(), cleanEmail, userPassword);
        setSuccess("تم إنشاء حسابك وحفظ كلمة المرور بنجاح في النظام!");
      } else {
        u = await loginWithEmailAndPassword(cleanEmail, userPassword);
        setSuccess("تم تسجيل الدخول بنجاح ومطابقة كلمة المرور والمستوى!");
      }

      setTimeout(() => {
        if (onSuccess) onSuccess(u);
        onClose();
      }, 500);
    } catch (err: any) {
      console.warn("Email/Password Auth notice:", err?.message || err);
      setError(err.message || "حدث خطأ أثناء الاتصال بالنظام، يرجى المحاولة مرة أخرى.");
    } finally {
      setLoading(false);
    }
  };

  // Step 3 Direct Email & Password Set Submit
  const handleStep3DirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = step3Email.trim().toLowerCase();

    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("يرجى إدخال بريد Google الإلكتروني بشكل صحيح.");
      return;
    }

    if (!step3SetPasswordMode) {
      setError(null);
      setSuccess("يرجى إدخال كلمة المرور الجديدة مرتين وتأكيد الحفظ في الموقع.");
      setStep3SetPasswordMode(true);
      return;
    }

    // Entering new password twice
    if (!step3Password.trim() || step3Password.length < 6) {
      setError("كلمة المرور يجب أن تتكون من 6 خانات على الأقل.");
      return;
    }

    if (step3Password !== step3ConfirmPassword) {
      setError("كلمتا المرور غير متطابقتين! يرجى التأكد من كتابة نفس كلمة المرور مرتين بشكل متطابق.");
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const u = await attachPasswordToUserAccount(cleanEmail, step3Password);

      setSuccess("تم ربط وإضافة كلمة المرور الجديدة بنجاح إلى الإيميل المسجل بالنظام وتأكيد الدخول!");
      setTimeout(() => {
        if (onSuccess) onSuccess(u);
        onClose();
      }, 600);
    } catch (err: any) {
      console.warn("Step 3 Auth Notice:", err);
      setError(err.message || "حدث خطأ أثناء حفظ كلمة المرور والبريد، يرجى المحاولة مرة أخرى.");
    } finally {
      setLoading(false);
    }
  };

  // Handle Admin Login
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminEmail.trim() || !adminPassword.trim()) {
      setError("يرجى إدخال البريد الإلكتروني وكلمة المرور الخاصة بالمسؤول.");
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const u = await loginWithEmailAndPassword(adminEmail.trim(), adminPassword);
      if (onSuccess) onSuccess(u);
      onClose();
    } catch (err: any) {
      console.warn("Admin login notice:", err);
      setError(err.message || "بيانات دخول المسؤول غير صحيحة.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs dir-rtl animate-fade-in">
      <div className="bg-white border-2 border-emerald-100 rounded-3xl shadow-2xl max-w-md w-full overflow-hidden relative">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-emerald-900 text-white p-6 relative text-center">
          {!isMandatory && (
            <button
              onClick={onClose}
              className="absolute top-4 left-4 p-2 text-emerald-200 hover:text-white hover:bg-white/10 rounded-full transition-all cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}

          <div className="flex flex-col items-center justify-center gap-3">
            <div className="w-14 h-14 bg-white/15 rounded-2xl flex items-center justify-center border border-white/20 shadow-inner shrink-0">
              <GraduationCap className="w-8 h-8 text-emerald-200" />
            </div>
            <div>
              <h2 className="text-xl font-black tracking-tight text-white">AMK English Academy</h2>
              <p className="text-xs text-emerald-200 font-bold mt-1">تسجيل الدخول والتعرف التلقائي على الحساب بجميع السيرفرات</p>
            </div>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-6 space-y-4">

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3.5 rounded-2xl text-xs font-bold space-y-2 animate-fade-in text-right">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>

              {/* Quick Action Button when email is already registered */}
              {error.includes("مسجل بالفعل") && (
                <button
                  type="button"
                  onClick={() => {
                    setIsRegistering(false);
                    setError(null);
                  }}
                  className="w-full py-2 px-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-black text-[11px] transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>انتقال إلى تسجيل الدخول (حساب قديم)</span>
                </button>
              )}

              {/* Quick Retry Button when quick login fails */}
              {error.includes("فشل تسجيل الدخول") && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      handleQuickMockLogin();
                    }}
                    className="w-full py-2 px-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-black text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>إعادة المحاولة فوراً 🔄</span>
                  </button>
                </div>
              )}

              {/* Quick Action Button when credentials are incorrect or missing */}
              {error.includes("خطأ في البريد الإلكتروني أو كلمة المرور") && (
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRegistering(true);
                      setError(null);
                    }}
                    className="flex-1 py-2 px-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-black text-[10px] transition-all cursor-pointer flex items-center justify-center gap-1 shadow-xs"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>إنشاء حساب جديد</span>
                  </button>
                  
                  <button
                    type="button"
                    onClick={() => setError(null)}
                    className="py-2 px-3 bg-white border border-rose-300 hover:bg-rose-100 text-rose-900 rounded-xl font-extrabold text-[10px] transition-all cursor-pointer"
                  >
                    محاولة جديدة
                  </button>
                </div>
              )}
            </div>
          )}

          {success && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 animate-fade-in text-right">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* Mode Switcher Tabs */}
          <div className="flex bg-gray-100 p-1 rounded-2xl text-xs font-black">
            <button
              type="button"
              onClick={() => {
                setAuthMode("google");
                setError(null);
              }}
              className={`flex-1 py-2.5 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                authMode === "google"
                  ? "bg-white text-emerald-950 shadow-xs border border-emerald-200"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              <Globe className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>دخول Google (حساب قديم / جديد)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthMode("email");
                setError(null);
              }}
              className={`flex-1 py-2.5 px-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                authMode === "email"
                  ? "bg-white text-emerald-950 shadow-xs border border-emerald-200"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              <Mail className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>إنشاء حساب جديد / البريد</span>
            </button>
          </div>

          {/* MODE 1: Google Login with Multi-Server 3 Verification Steps */}
          {authMode === "google" && (
            <div className="space-y-4 animate-fade-in">
              {/* 3 Verification Steps Status Indicators */}
              <div className="bg-gray-50 border border-gray-200/80 p-3.5 rounded-2xl space-y-2">
                <div className="flex items-center justify-between text-xs font-black text-gray-800 border-b border-gray-200 pb-2">
                  <span>مراحل التحقق الثلاث (متوافق مع أي سيرفر جديد):</span>
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                </div>
                
                <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-black pt-1">
                  <div className={`p-2 rounded-xl transition-all border ${
                    verificationStep === 1 ? "bg-emerald-100 text-emerald-950 border-emerald-400 scale-102 shadow-xs" :
                    (verificationStep && verificationStep > 1) ? "bg-emerald-50 text-emerald-800 border-emerald-200" :
                    "bg-white text-gray-400 border-gray-200"
                  }`}>
                    <div className="font-extrabold text-[9px] text-gray-500">التحقق 1</div>
                    <div>نافذة Google</div>
                  </div>

                  <div className={`p-2 rounded-xl transition-all border ${
                    verificationStep === 2 ? "bg-emerald-100 text-emerald-950 border-emerald-400 scale-102 shadow-xs" :
                    (verificationStep && verificationStep > 2) ? "bg-emerald-50 text-emerald-800 border-emerald-200" :
                    "bg-white text-gray-400 border-gray-200"
                  }`}>
                    <div className="font-extrabold text-[9px] text-gray-500">التحقق 2</div>
                    <div>اختيار الحساب</div>
                  </div>

                  <div className={`p-2 rounded-xl transition-all border ${
                    verificationStep === 3 ? "bg-amber-100 text-amber-950 border-amber-400 scale-102 shadow-xs" :
                    "bg-white text-gray-400 border-gray-200"
                  }`}>
                    <div className="font-extrabold text-[9px] text-gray-500">التحقق 3</div>
                    <div>البريد المباشر</div>
                  </div>
                </div>

                {stepMessage && (
                  <p className="text-[11px] font-bold text-emerald-900 bg-emerald-50/80 p-2 rounded-xl border border-emerald-200/60 mt-1 text-center animate-fade-in">
                    {stepMessage}
                  </p>
                )}
              </div>

              {verificationStep === 3 ? (
                <form onSubmit={handleStep3DirectSubmit} className="space-y-3 bg-gradient-to-br from-amber-50/60 via-orange-50/30 to-amber-50/60 p-4 rounded-2xl border border-amber-200/80 text-right animate-fade-in">
                  <div className="flex items-center justify-between border-b border-amber-200/60 pb-2">
                    <span className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                      <Mail className="w-4 h-4 text-amber-600" />
                      {step3SetPasswordMode
                        ? "تعيين كلمة المرور الجديدة للحساب"
                        : "التحقق 3: أدخل بريد Google لاسترجاع بياناتك"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (step3SetPasswordMode) {
                          setStep3SetPasswordMode(false);
                          setError(null);
                        } else {
                          setVerificationStep(null);
                          setStepMessage(null);
                          setRequireVerificationCode(false);
                        }
                      }}
                      className="text-[11px] font-bold text-gray-500 hover:text-gray-800 flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>رجوع</span>
                    </button>
                  </div>

                  {!step3SetPasswordMode ? (
                    <>
                      <p className="text-[11px] font-bold text-amber-900 leading-relaxed">
                        أدخل بريدك الإلكتروني للانتقال لصفحة كتابة كلمة المرور الجديدة مرتين وتأكيد حفظها في الموقع:
                      </p>

                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-amber-950 block">البريد الإلكتروني (Google / Email)</label>
                        <input
                          type="email"
                          required
                          placeholder="example@gmail.com"
                          value={step3Email}
                          onChange={(e) => setStep3Email(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-xs font-bold text-gray-900 focus:outline-none focus:border-amber-600 dir-ltr text-right shadow-xs"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 bg-amber-600 hover:bg-amber-700 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
                      >
                        {loading ? (
                          <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                          <KeyRound className="w-4 h-4" />
                        )}
                        <span>متابعة وتعيين كلمة المرور الجديدة (كتابتها مرتين)</span>
                      </button>
                    </>
                  ) : (
                    /* Double Password Entry Step for Step 3 */
                    <div className="space-y-3 pt-1">
                      <div className="bg-amber-100/70 border border-amber-300 rounded-2xl p-3 space-y-1 text-right">
                        <span className="text-[10px] font-black text-amber-900 block">البريد الإلكتروني المحدد:</span>
                        <p className="text-xs font-extrabold text-amber-950 dir-ltr text-right">
                          {step3Email}
                        </p>
                      </div>

                      {/* New Password Input 1 */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-amber-950 block">
                          كلمة المرور الجديدة (6 خانات على الأقل)
                        </label>
                        <div className="relative">
                          <input
                            type={showStep3Password ? "text" : "password"}
                            required
                            placeholder="••••••••"
                            value={step3Password}
                            onChange={(e) => setStep3Password(e.target.value)}
                            className="w-full pl-10 pr-3.5 py-2 bg-white border border-amber-300 rounded-xl text-xs font-bold text-gray-900 focus:outline-none focus:border-amber-600 dir-ltr text-right"
                          />
                          <button
                            type="button"
                            onClick={() => setShowStep3Password(!showStep3Password)}
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-amber-700 transition-colors p-1 cursor-pointer"
                            title={showStep3Password ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                          >
                            {showStep3Password ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {/* New Password Input 2 (Confirm) */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-black text-amber-950 block">
                          تأكيد كلمة المرور الجديدة (إعادة كتابتها متطابقة)
                        </label>
                        <div className="relative">
                          <input
                            type={showStep3ConfirmPassword ? "text" : "password"}
                            required
                            placeholder="••••••••"
                            value={step3ConfirmPassword}
                            onChange={(e) => setStep3ConfirmPassword(e.target.value)}
                            className={`w-full pl-10 pr-3.5 py-2 bg-white border ${
                              step3ConfirmPassword && step3Password !== step3ConfirmPassword ? "border-rose-400 bg-rose-50/30" : "border-amber-300"
                            } rounded-xl text-xs font-bold text-gray-900 focus:outline-none focus:border-amber-600 dir-ltr text-right`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowStep3ConfirmPassword(!showStep3ConfirmPassword)}
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-amber-700 transition-colors p-1 cursor-pointer"
                            title={showStep3ConfirmPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                          >
                            {showStep3ConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                        {step3ConfirmPassword && (
                          <span
                            className={`text-[10px] font-bold block text-right pt-0.5 ${
                              step3Password === step3ConfirmPassword ? "text-emerald-700" : "text-rose-600"
                            }`}
                          >
                            {step3Password === step3ConfirmPassword ? "✓ كلمتا المرور متطابقتان" : "⚠ كلمتا المرور غير متطابقتين!"}
                          </span>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 bg-amber-600 hover:bg-amber-700 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 mt-1"
                      >
                        {loading ? (
                          <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                          <Check className="w-4 h-4" />
                        )}
                        <span>حفظ البريد وكلمة المرور في الموقع وتأكيد الدخول</span>
                      </button>
                    </div>
                  )}
                </form>
              ) : (
                <div className="space-y-3 text-center">
                  {/* Primary Authentic Google OAuth Login Button */}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGoogleSignIn}
                    className="w-full py-4 px-5 bg-white hover:bg-emerald-50/50 border-2 border-emerald-600 hover:border-emerald-700 rounded-2xl text-sm font-black text-gray-900 shadow-md hover:shadow-lg transition-all transform active:scale-98 flex items-center justify-between gap-3 cursor-pointer group"
                  >
                    <div className="flex items-center gap-3">
                      <svg className="w-5 h-5 shrink-0 transition-transform group-hover:scale-110" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                      </svg>
                      <span className="text-emerald-950 font-black text-xs sm:text-sm">
                        {loading ? "جاري الاتصال بـ Google..." : "تسجيل الدخول باستخدام حساب Google الحقيقي"}
                      </span>
                    </div>
                    <span className="bg-emerald-600 text-white text-[10px] font-black px-2.5 py-1 rounded-full shadow-xs flex items-center gap-1 shrink-0">
                      حساب حقيقي 🌐
                    </span>
                  </button>

                  {/* Secondary Quick Demo Login Option */}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleQuickMockLogin}
                    className="w-full py-2.5 px-4 bg-gray-50 hover:bg-gray-100 border border-gray-300 rounded-xl text-xs font-bold text-gray-700 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {loading ? (
                      <RefreshCw className="w-4 h-4 text-emerald-700 animate-spin" />
                    ) : (
                      <Zap className="w-4 h-4 text-amber-500" />
                    )}
                    <span>
                      {loading ? "جارٍ تسجيل الدخول..." : "تسجيل دخول تجريبي سريع (Quick Demo)"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setVerificationStep(3);
                      setStepMessage("التحقق المباشر بريد Google الإلكتروني:");
                    }}
                    className="text-[11px] font-bold text-gray-500 hover:text-emerald-800 transition-colors cursor-pointer underline block mx-auto"
                  >
                    الانتقال المباشر إلى (التحقق 3) بالبريد
                  </button>
                </div>
              )}
            </div>
          )}

          {/* MODE 2: Email & Password Form (Register or Login) */}
          {authMode === "email" && (
            <form onSubmit={handleEmailPasswordAuth} className="space-y-3 bg-gray-50 p-4 rounded-2xl border border-gray-200 text-right animate-fade-in">
              <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                <span className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-emerald-700" />
                  {isRegistering ? "إنشاء حساب جديد (كتابة كلمة المرور مرتين)" : "تسجيل الدخول"}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setIsRegistering(!isRegistering);
                    setError(null);
                  }}
                  className="text-[11px] font-black text-emerald-700 hover:underline cursor-pointer"
                >
                  {isRegistering ? "لديك حساب قديم؟ سجل دخولك" : "حساب جديد؟ إنشاء حساب جديد"}
                </button>
              </div>

              {isRegistering && (
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-gray-700 block">الاسم الكامل</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: أحمد علي"
                    value={emailName}
                    onChange={(e) => setEmailName(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-gray-300 rounded-xl text-xs font-bold text-gray-900 focus:outline-none focus:border-emerald-600 text-right"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[10px] font-black text-gray-700 block">البريد الإلكتروني (Gmail / Email)</label>
                <input
                  type="email"
                  required
                  placeholder="example@gmail.com"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-gray-300 rounded-xl text-xs font-bold text-gray-900 focus:outline-none focus:border-emerald-600 dir-ltr text-right"
                />
              </div>

              {/* Password Field 1 with Eye Button */}
              <div className="space-y-1">
                <label className="text-[10px] font-black text-gray-700 block">
                  {isRegistering ? "كلمة المرور الجديدة (6 خانات على الأقل)" : "كلمة المرور (6 خانات على الأقل)"}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    placeholder="••••••••"
                    value={userPassword}
                    onChange={(e) => setUserPassword(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2 bg-white border border-gray-300 rounded-xl text-xs font-bold text-gray-900 focus:outline-none focus:border-emerald-600 dir-ltr text-right"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-emerald-700 transition-colors p-1 cursor-pointer"
                    title={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm Password Field 2 with Eye Button (Only for Register) */}
              {isRegistering && (
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-gray-700 block">
                    تأكيد كلمة المرور الجديدة (إعادة كتابتها متطابقة)
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      required
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={`w-full pl-10 pr-3.5 py-2 bg-white border ${
                        confirmPassword && userPassword !== confirmPassword ? "border-rose-400 bg-rose-50/30" : "border-gray-300"
                      } rounded-xl text-xs font-bold text-gray-900 focus:outline-none focus:border-emerald-600 dir-ltr text-right`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-emerald-700 transition-colors p-1 cursor-pointer"
                      title={showConfirmPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {confirmPassword && (
                    <span
                      className={`text-[10px] font-bold block text-right pt-0.5 ${
                        userPassword === confirmPassword ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {userPassword === confirmPassword ? "✓ كلمتا المرور متطابقتان" : "⚠ كلمتا المرور غير متطابقتين!"}
                    </span>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-emerald-800 hover:bg-emerald-900 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 mt-2"
              >
                {loading ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : isRegistering ? (
                  <UserPlus className="w-4 h-4" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                <span>
                  {loading
                    ? "جاري الحفظ وتأكيد الدخول..."
                    : isRegistering
                    ? "إنشاء حساب جديد وحفظ كلمة المرور"
                    : "تسجيل الدخول ومطابقة كلمة المرور"}
                </span>
              </button>
            </form>
          )}

          {/* Admin Login Section at the Bottom */}
          <div className="pt-2 border-t border-gray-100 text-center">
            {!showAdminForm ? (
              <button
                type="button"
                onClick={() => {
                  setShowAdminForm(true);
                  setError(null);
                }}
                className="text-xs font-bold text-gray-500 hover:text-emerald-800 transition-colors cursor-pointer underline flex items-center justify-center gap-1.5 mx-auto"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>تسجيل دخول المسؤول (الأدمن)</span>
              </button>
            ) : (
              <form onSubmit={handleAdminLogin} className="space-y-3 pt-2 text-right bg-gray-50 p-4 rounded-2xl border border-gray-200 animate-fade-in">
                <div className="flex items-center justify-between border-b border-gray-200 pb-2">
                  <span className="text-xs font-black text-gray-900 flex items-center gap-1">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    دخول المسؤول بكلمة المرور
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAdminForm(false)}
                    className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-gray-600 block">بريد المسؤول</label>
                  <input
                    type="email"
                    required
                    placeholder="admin@example.com"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs font-bold text-gray-900 focus:outline-none focus:border-emerald-600 dir-ltr text-right"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-gray-600 block">كلمة المرور</label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs font-bold text-gray-900 focus:outline-none focus:border-emerald-600 dir-ltr text-right"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-black text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{loading ? "جاري التحقق..." : "دخول إلى لوحة الإدارة"}</span>
                </button>
              </form>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}
