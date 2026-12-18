import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  INITIAL_MENTORS,
  MEETING_TYPES,
  filterMentors,
  generateFallbackMentorReply,
} from '../../utils/mentorData';
import { extractSkillsFromResume } from '../../utils/jobMatchingEngine';
import { sendMentorChatMessage } from '../../utils/gemini';
import { validateRequiredText } from '../../utils/validation';
import {
  Users,
  Search,
  MessageSquare,
  Video,
  Calendar,
  Clock,
  Star,
  Building2,
  Briefcase,
  Send,
  X,
  Mic,
  MicOff,
  VideoOff,
  PhoneOff,
  CheckCircle2,
  UserPlus,
  Copy,
  Check,
  Sparkles,
  Loader2,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';

const CUSTOM_MENTORS_KEY = 'resumate_custom_mentors';
const MENTOR_CHATS_KEY = 'resumate_mentor_chats';
const MENTOR_MEETINGS_KEY = 'resumate_mentor_meetings';

function readStoredJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function formatCallDuration(totalSeconds) {
  const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const secs = String(totalSeconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export default function MentorConnectView({ resumeData, user, addToast }) {
  const chatAbortRef = useRef(null);
  const chatEndRef = useRef(null);
  const localVideoRef = useRef(null);
  const mediaStreamRef = useRef(null);

  // 1. Directory & Registration State
  const [customMentors, setCustomMentors] = useState(() => {
    const saved = readStoredJson(CUSTOM_MENTORS_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });
  const allMentors = useMemo(
    () => [...customMentors, ...INITIAL_MENTORS],
    [customMentors]
  );

  // 2. Navigation & Filters
  const [activeTab, setActiveTab] = useState('directory'); // 'directory' | 'meetings' | 'become'
  const [searchQuery, setSearchQuery] = useState('');
  const [companyFilter, setCompanyFilter] = useState('all');
  const [onlineOnly, setOnlineOnly] = useState(false);

  // 3. Persistent Chat & Meetings State
  const [chatsByMentor, setChatsByMentor] = useState(() => {
    const saved = readStoredJson(MENTOR_CHATS_KEY, {});
    return saved && typeof saved === 'object' ? saved : {};
  });
  const [meetings, setMeetings] = useState(() => {
    const saved = readStoredJson(MENTOR_MEETINGS_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });

  // 4. Active Modals (1:1 Chat, Booking, Face-to-Face Call Room)
  const [activeChatMentor, setActiveChatMentor] = useState(null);
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatSuggestions, setChatSuggestions] = useState([]);

  const [bookingMentor, setBookingMentor] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [selectedMeetingType, setSelectedMeetingType] = useState(MEETING_TYPES[0]);
  const [bookingAgenda, setBookingAgenda] = useState('');
  const [bookingError, setBookingError] = useState('');

  const [activeCallMeeting, setActiveCallMeeting] = useState(null);
  const [isMicOn, setIsMicOn] = useState(true);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [cameraNotice, setCameraNotice] = useState('');
  const [callSeconds, setCallSeconds] = useState(0);
  const [copiedMeetingId, setCopiedMeetingId] = useState(null);

  // 5. "Become a Mentor" Form State
  const [mentorForm, setMentorForm] = useState({
    name: user?.name && !user?.isGuest ? user.name : '',
    company: '',
    role: '',
    experience: '3 yrs',
    expertise: '',
    slots: 'Today, 07:30 PM, Tomorrow, 06:00 PM',
    bio: '',
  });
  const [mentorFormError, setMentorFormError] = useState('');

  const candidateSkills = useMemo(() => extractSkillsFromResume(resumeData), [resumeData]);
  const candidateRole = resumeData?.personal?.roleTitle || '';
  const candidateName = user?.name || resumeData?.personal?.fullName || 'Applicant';

  const companyOptions = useMemo(() => {
    const set = new Set(allMentors.map((m) => m.company).filter(Boolean));
    return Array.from(set).sort();
  }, [allMentors]);

  const filteredMentors = useMemo(() => {
    return filterMentors(allMentors, { searchQuery, companyFilter, onlineOnly });
  }, [allMentors, searchQuery, companyFilter, onlineOnly]);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_MENTORS_KEY, JSON.stringify(customMentors));
    } catch {}
  }, [customMentors]);

  useEffect(() => {
    try {
      localStorage.setItem(MENTOR_CHATS_KEY, JSON.stringify(chatsByMentor));
    } catch {}
  }, [chatsByMentor]);

  useEffect(() => {
    try {
      localStorage.setItem(MENTOR_MEETINGS_KEY, JSON.stringify(meetings));
    } catch {}
  }, [meetings]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [chatsByMentor, activeChatMentor, isSendingChat]);

  // Call timer
  useEffect(() => {
    if (!activeCallMeeting) {
      setCallSeconds(0);
      return undefined;
    }
    const timer = setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [activeCallMeeting]);

  const stopMediaTracks = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    return () => {
      if (chatAbortRef.current) chatAbortRef.current.abort();
      stopMediaTracks();
    };
  }, []);

  // Match mentors using user's resume role
  const handleMatchResumeRole = () => {
    if (!candidateRole.trim()) {
      setSearchQuery('');
      return;
    }
    const firstWord = candidateRole.trim().split(/\s+/)[0];
    setSearchQuery(firstWord);
    setCompanyFilter('all');
    if (addToast) addToast(`Filtered mentors matching "${firstWord}" from your resume.`, 'info');
  };

  // Open 1:1 Doubt Chat with a Mentor
  const handleOpenChat = (mentor) => {
    setActiveChatMentor(mentor);
    setChatInput('');
    setChatSuggestions([
      `How is the interview process at ${mentor.company}?`,
      `What skills matter most for ${mentor.role}?`,
      'Can you help review my resume doubts?',
    ]);
    setChatsByMentor((prev) => {
      if (Array.isArray(prev[mentor.id]) && prev[mentor.id].length > 0) return prev;
      return {
        ...prev,
        [mentor.id]: [
          {
            id: `welcome-${mentor.id}`,
            sender: 'mentor',
            text: `Hi ${candidateName}! I'm ${mentor.name}, currently working as ${mentor.role} at ${mentor.company}. Drop any doubts you have about interviews, role expectations, or book a 1:1 face-to-face call!`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ],
      };
    });
  };

  // Send message in 1:1 chat (Gemini API with automatic fallback reply)
  const handleSendMessage = async (overrideText = null, targetMentor = activeChatMentor) => {
    const text = (typeof overrideText === 'string' ? overrideText : chatInput).trim();
    if (!text || !targetMentor || isSendingChat) return;

    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setChatsByMentor((prev) => ({
      ...prev,
      [targetMentor.id]: [...(prev[targetMentor.id] || []), userMsg],
    }));
    if (!overrideText) setChatInput('');

    if (chatAbortRef.current) chatAbortRef.current.abort();
    const controller = new AbortController();
    chatAbortRef.current = controller;
    setIsSendingChat(true);

    try {
      const response = await sendMentorChatMessage({
        mentor: targetMentor,
        userMessage: text,
        candidateName,
        candidateRole,
        candidateSkills,
        signal: controller.signal,
      });

      const mentorReply = {
        id: `mentor-${Date.now()}`,
        sender: 'mentor',
        text: response.reply,
        source: 'AI Assisted',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setChatsByMentor((prev) => ({
        ...prev,
        [targetMentor.id]: [...(prev[targetMentor.id] || []), mentorReply],
      }));
      if (Array.isArray(response.followUpSuggestions) && response.followUpSuggestions.length > 0) {
        setChatSuggestions(response.followUpSuggestions);
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
      const fallback = generateFallbackMentorReply({
        mentor: targetMentor,
        userMessage: text,
        candidateRole,
      });
      const mentorReply = {
        id: `mentor-${Date.now()}`,
        sender: 'mentor',
        text: fallback.reply,
        source: 'Insider Guide',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setChatsByMentor((prev) => ({
        ...prev,
        [targetMentor.id]: [...(prev[targetMentor.id] || []), mentorReply],
      }));
      setChatSuggestions(fallback.followUpSuggestions);
    } finally {
      setIsSendingChat(false);
    }
  };

  // Open Face-to-Face Booking Modal
  const handleOpenBooking = (mentor) => {
    setBookingMentor(mentor);
    setSelectedSlot(mentor.availableSlots?.[0] || 'Tomorrow, 07:00 PM');
    setSelectedMeetingType(MEETING_TYPES[0]);
    setBookingAgenda('');
    setBookingError('');
  };

  const handleConfirmBooking = (e) => {
    e.preventDefault();
    const agendaErr = validateRequiredText(bookingAgenda, 'Doubt or meeting agenda', 5);
    if (agendaErr) {
      setBookingError(agendaErr);
      return;
    }

    const roomCode = `rsm-${Math.random().toString(36).slice(2, 8)}`;
    const newMeeting = {
      id: `meet-${Date.now()}`,
      mentorId: bookingMentor.id,
      mentorName: bookingMentor.name,
      mentorInitials: bookingMentor.initials,
      mentorRole: bookingMentor.role,
      mentorCompany: bookingMentor.company,
      slot: selectedSlot,
      type: selectedMeetingType,
      agenda: bookingAgenda.trim(),
      status: 'Scheduled',
      roomLink: `https://meet.resumate.io/${roomCode}`,
      createdAt: new Date().toISOString(),
    };

    setMeetings((prev) => [newMeeting, ...prev]);
    setBookingMentor(null);
    setActiveTab('meetings');
    if (addToast) {
      addToast(`Face-to-face meeting booked with ${newMeeting.mentorName} (${newMeeting.slot})!`, 'success');
    }
  };

  // Join Face-to-Face Video Call Room
  const handleJoinCall = (meeting) => {
    setActiveCallMeeting(meeting);
    setIsMicOn(true);
    setIsCameraOn(false);
    setCameraNotice('');
    setCallSeconds(0);
    // Ensure chat thread exists for live in-call messaging
    const matchedMentor = allMentors.find((m) => m.id === meeting.mentorId) || {
      id: meeting.mentorId,
      name: meeting.mentorName,
      role: meeting.mentorRole,
      company: meeting.mentorCompany,
      expertise: ['Interview Prep'],
    };
    setChatsByMentor((prev) => {
      if (Array.isArray(prev[matchedMentor.id]) && prev[matchedMentor.id].length > 0) return prev;
      return {
        ...prev,
        [matchedMentor.id]: [
          {
            id: `call-welcome-${Date.now()}`,
            sender: 'mentor',
            text: `Welcome to our 1:1 face-to-face session! I see your agenda: "${meeting.agenda}". Let's walk through your doubts step by step.`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ],
      };
    });
  };

  const handleToggleCamera = async () => {
    if (isCameraOn) {
      stopMediaTracks();
      setIsCameraOn(false);
      setCameraNotice('');
      return;
    }

    if (!navigator?.mediaDevices?.getUserMedia) {
      setCameraNotice('Browser camera API unavailable; showing avatar preview.');
      setIsCameraOn(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: isMicOn });
      mediaStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      setIsCameraOn(true);
      setCameraNotice('');
    } catch {
      setCameraNotice('Camera access denied or unavailable; using avatar video preview.');
      setIsCameraOn(true);
    }
  };

  const handleEndCall = () => {
    stopMediaTracks();
    if (activeCallMeeting) {
      setMeetings((prev) =>
        prev.map((m) =>
          m.id === activeCallMeeting.id ? { ...m, status: 'Completed' } : m
        )
      );
      if (addToast) addToast('Face-to-face session ended.', 'info');
    }
    setActiveCallMeeting(null);
    setIsCameraOn(false);
    setCameraNotice('');
  };

  const handleCancelMeeting = (meetingId) => {
    setMeetings((prev) => prev.filter((m) => m.id !== meetingId));
    if (addToast) addToast('Meeting cancelled.', 'info');
  };

  const handleCopyMeetingLink = (meeting) => {
    navigator.clipboard.writeText(meeting.roomLink);
    setCopiedMeetingId(meeting.id);
    if (addToast) addToast('Meeting link copied!', 'success');
    setTimeout(() => setCopiedMeetingId(null), 2000);
  };

  // Become a Mentor Submission
  const handleRegisterMentor = (e) => {
    e.preventDefault();
    const nameErr = validateRequiredText(mentorForm.name, 'Full name', 2);
    const compErr = validateRequiredText(mentorForm.company, 'Current company', 2);
    const roleErr = validateRequiredText(mentorForm.role, 'Current job role', 2);
    const bioErr = validateRequiredText(mentorForm.bio, 'Guidance bio', 10);

    const firstErr = nameErr || compErr || roleErr || bioErr;
    if (firstErr) {
      setMentorFormError(firstErr);
      return;
    }

    const parts = mentorForm.name.trim().split(/\s+/);
    const initials = parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || 'MN';
    const expertiseList = mentorForm.expertise
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const slotList = mentorForm.slots
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const newMentor = {
      id: `custom-mentor-${Date.now()}`,
      name: mentorForm.name.trim(),
      initials,
      role: mentorForm.role.trim(),
      company: mentorForm.company.trim(),
      experience: mentorForm.experience.trim() || '3 yrs',
      location: 'Remote / Hybrid',
      rating: 5.0,
      sessionsCompleted: 1,
      isOnline: true,
      languages: ['English', 'Hindi'],
      expertise: expertiseList.length > 0 ? expertiseList : ['Interview Guidance', 'Resume Review'],
      availableSlots: slotList.length > 0 ? slotList : ['Tomorrow, 07:00 PM'],
      bio: mentorForm.bio.trim(),
      interviewInsights: `Ask ${mentorForm.name.trim()} directly about ${mentorForm.company.trim()} interview expectations and role prep.`,
      isCommunityRegistered: true,
    };

    setCustomMentors((prev) => [newMentor, ...prev]);
    setMentorFormError('');
    setMentorForm({
      name: '',
      company: '',
      role: '',
      experience: '3 yrs',
      expertise: '',
      slots: 'Today, 07:30 PM, Tomorrow, 06:00 PM',
      bio: '',
    });
    setActiveTab('directory');
    if (addToast) {
      addToast(`Welcome as a Mentor! Applicants targeting ${newMentor.company} can now connect with you.`, 'success');
    }
  };

  const activeChatMessages = activeChatMentor ? chatsByMentor[activeChatMentor.id] || [] : [];

  const activeCallMentorObj = useMemo(() => {
    if (!activeCallMeeting) return null;
    return (
      allMentors.find((m) => m.id === activeCallMeeting.mentorId) || {
        id: activeCallMeeting.mentorId,
        name: activeCallMeeting.mentorName,
        initials: activeCallMeeting.mentorInitials,
        role: activeCallMeeting.mentorRole,
        company: activeCallMeeting.mentorCompany,
        expertise: ['Interview Prep'],
      }
    );
  }, [activeCallMeeting, allMentors]);

  return (
    <div className="py-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-8 animate-fadeIn">
      {/* 1. HEADER & MODE TABS */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-white/10">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-mono font-semibold">
            <Users className="w-3.5 h-3.5" />
            <span>1:1 INSIDER MENTORSHIP • CHAT &amp; VIDEO MEETINGS</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Company &amp; Role Mentor Connect
          </h1>
          <p className="text-sm text-slate-400 max-w-2xl">
            Applying to a company or role? Connect with insiders already working there to clear doubts via live chat or book a 1:1 face-to-face interview prep meeting.
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 bg-[#090f1d] p-1.5 rounded-2xl border border-white/10 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('directory')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeTab === 'directory'
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Find Mentors ({allMentors.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('meetings')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeTab === 'meetings'
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span>My Meetings ({meetings.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('become')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              activeTab === 'become'
                ? 'bg-violet-500 text-slate-950 shadow-md shadow-violet-500/20'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Become a Mentor</span>
          </button>
        </div>
      </div>

      {/* TAB 1: FIND INSIDER MENTORS */}
      {activeTab === 'directory' && (
        <div className="space-y-6">
          {/* Search & Filters Bar */}
          <div className="p-4 rounded-2xl bg-[#090f1d] border border-white/10 grid grid-cols-1 md:grid-cols-12 gap-3 items-center shadow-lg">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by company, role, or skill (e.g. Amazon, React, ML)..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="md:col-span-3">
              <select
                aria-label="Filter by company"
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                <option value="all" className="bg-[#090f1d]">All Companies</option>
                {companyOptions.map((company) => (
                  <option key={company} value={company} className="bg-[#090f1d]">
                    {company}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setOnlineOnly((prev) => !prev)}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  onlineOnly
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${onlineOnly ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                <span>Online Now</span>
              </button>

              {candidateRole && (
                <button
                  type="button"
                  onClick={handleMatchResumeRole}
                  className="px-3 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-xs font-bold text-cyan-300 flex items-center gap-1.5 transition-all"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Match My Role</span>
                </button>
              )}
            </div>
          </div>

          {/* Mentor Grid */}
          {filteredMentors.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#090f1d] border border-white/10 text-center space-y-3">
              <Users className="w-8 h-8 text-cyan-400 mx-auto opacity-70" />
              <p className="text-sm text-slate-300">No mentors matched your current filter.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCompanyFilter('all');
                  setOnlineOnly(false);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-xs font-bold text-cyan-300"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredMentors.map((mentor) => (
                <div
                  key={mentor.id}
                  className="p-5 rounded-2xl bg-[#090f1d] border border-white/10 hover:border-cyan-500/40 shadow-lg flex flex-col justify-between space-y-4 transition-all"
                >
                  <div className="space-y-3.5">
                    {/* Top Profile Row */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-500/30 to-violet-500/30 border border-cyan-500/40 flex items-center justify-center font-black text-sm text-white shrink-0">
                          {mentor.initials}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-sm font-bold text-white">{mentor.name}</h3>
                            <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" title="Verified Company Insider" />
                          </div>
                          <p className="text-xs text-cyan-300 font-semibold flex items-center gap-1">
                            <Briefcase className="w-3 h-3" />
                            <span>{mentor.role}</span>
                          </p>
                          <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <Building2 className="w-3 h-3 text-amber-400" />
                            <span>{mentor.company} • {mentor.experience}</span>
                          </p>
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                          mentor.isOnline
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                            : 'bg-slate-800 border-white/10 text-slate-400'
                        }`}
                      >
                        {mentor.isOnline ? 'Online' : 'By Slot'}
                      </span>
                    </div>

                    {/* Rating & Sessions */}
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 bg-black/30 px-3 py-1.5 rounded-xl border border-white/5">
                      <span className="flex items-center gap-1 text-amber-300 font-bold">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        <span>{mentor.rating}</span>
                      </span>
                      <span>{mentor.sessionsCompleted} 1:1 sessions</span>
                      <span>{(mentor.languages || ['English']).join('/')}</span>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">{mentor.bio}</p>

                    {/* Expertise Tags */}
                    <div className="flex flex-wrap gap-1.5">
                      {(mentor.expertise || []).map((skill) => (
                        <span
                          key={skill}
                          className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] font-mono text-slate-300"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-3 border-t border-white/10 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleOpenChat(mentor)}
                      className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Chat &amp; Doubts</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenBooking(mentor)}
                      className="px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 shadow-md shadow-cyan-500/20 transition-all cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>1:1 Meeting</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MY SCHEDULED FACE-TO-FACE MEETINGS */}
      {activeTab === 'meetings' && (
        <div className="space-y-4">
          {meetings.length === 0 ? (
            <div className="p-10 rounded-2xl bg-[#090f1d] border border-white/10 text-center space-y-3">
              <Video className="w-9 h-9 text-cyan-400 mx-auto opacity-70" />
              <h2 className="text-base font-bold text-white">No Face-to-Face Meetings Booked Yet</h2>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Pick a mentor working at your target company or role and schedule a 1:1 video call to clear interview doubts.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('directory')}
                className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-black"
              >
                Browse Mentors
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {meetings.map((meeting) => (
                <div
                  key={meeting.id}
                  className="p-5 rounded-2xl bg-[#090f1d] border border-white/10 space-y-4 shadow-lg"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-[10px] font-mono text-cyan-300 font-bold">
                        {meeting.type}
                      </span>
                      <h3 className="text-sm font-bold text-white mt-2">
                        {meeting.mentorName} • {meeting.mentorCompany}
                      </h3>
                      <p className="text-xs text-slate-400">{meeting.mentorRole}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                        meeting.status === 'Completed'
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                          : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                      }`}
                    >
                      {meeting.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{meeting.slot}</span>
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-black/30 border border-white/5 text-xs text-slate-300">
                    <span className="text-[10px] font-mono uppercase text-slate-400 block mb-1">
                      Doubts / Session Agenda
                    </span>
                    {meeting.agenda}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => handleJoinCall(meeting)}
                      className="flex-1 px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>Join Face-to-Face Call</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyMeetingLink(meeting)}
                      className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 flex items-center gap-1.5"
                    >
                      {copiedMeetingId === meeting.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Link</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCancelMeeting(meeting.id)}
                      className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs text-rose-300"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BECOME A MENTOR (INSIDER REGISTRATION) */}
      {activeTab === 'become' && (
        <form
          onSubmit={handleRegisterMentor}
          className="p-6 rounded-2xl bg-[#090f1d] border border-violet-500/30 max-w-2xl mx-auto space-y-4 shadow-xl"
        >
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-violet-400" />
              <span>Register as a Company / Role Mentor</span>
            </h2>
            <p className="text-xs text-slate-400">
              Already working at a company or role? List your profile so applicants can message you or book 1:1 face-to-face guidance calls.
            </p>
          </div>

          {mentorFormError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{mentorFormError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="mentor-name" className="text-[11px] font-mono text-slate-400 uppercase">
                Your Name
              </label>
              <input
                id="mentor-name"
                type="text"
                value={mentorForm.name}
                onChange={(e) => setMentorForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Siddharth Rao"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="mentor-company" className="text-[11px] font-mono text-slate-400 uppercase">
                Current Company
              </label>
              <input
                id="mentor-company"
                type="text"
                value={mentorForm.company}
                onChange={(e) => setMentorForm((p) => ({ ...p, company: e.target.value }))}
                placeholder="e.g. Microsoft, Swiggy, Zomato..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="mentor-role" className="text-[11px] font-mono text-slate-400 uppercase">
                Current Role
              </label>
              <input
                id="mentor-role"
                type="text"
                value={mentorForm.role}
                onChange={(e) => setMentorForm((p) => ({ ...p, role: e.target.value }))}
                placeholder="e.g. SDE-2 Backend Engineer"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="mentor-exp" className="text-[11px] font-mono text-slate-400 uppercase">
                Experience
              </label>
              <input
                id="mentor-exp"
                type="text"
                value={mentorForm.experience}
                onChange={(e) => setMentorForm((p) => ({ ...p, experience: e.target.value }))}
                placeholder="e.g. 4 yrs"
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="mentor-expertise" className="text-[11px] font-mono text-slate-400 uppercase">
              Skills / Interview Topics (comma separated)
            </label>
            <input
              id="mentor-expertise"
              type="text"
              value={mentorForm.expertise}
              onChange={(e) => setMentorForm((p) => ({ ...p, expertise: e.target.value }))}
              placeholder="e.g. React, System Design, DSA, Resume Review"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-white focus:outline-none focus:border-violet-500"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="mentor-slots" className="text-[11px] font-mono text-slate-400 uppercase">
              Available Meeting Slots (comma separated)
            </label>
            <input
              id="mentor-slots"
              type="text"
              value={mentorForm.slots}
              onChange={(e) => setMentorForm((p) => ({ ...p, slots: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-white focus:outline-none focus:border-violet-500"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="mentor-bio" className="text-[11px] font-mono text-slate-400 uppercase">
              How You Can Help Applicants
            </label>
            <textarea
              id="mentor-bio"
              rows={3}
              value={mentorForm.bio}
              onChange={(e) => setMentorForm((p) => ({ ...p, bio: e.target.value }))}
              placeholder="Share what rounds you cleared and what doubts you can help applicants resolve..."
              className="w-full p-3.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-white focus:outline-none focus:border-violet-500"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-500 to-cyan-500 hover:from-violet-400 hover:to-cyan-400 text-slate-950 font-black text-xs sm:text-sm transition-all cursor-pointer"
          >
            Publish Mentor Profile
          </button>
        </form>
      )}

      {/* MODAL 1: 1:1 DOUBT CHAT WITH MENTOR */}
      {activeChatMentor && (
        <div
          role="dialog"
          aria-label={`Chat with ${activeChatMentor.name}`}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-xl rounded-2xl bg-[#090f1d] border border-cyan-500/40 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            {/* Chat Header */}
            <div className="p-4 border-b border-white/10 bg-[#0d1529] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center font-bold text-sm text-white">
                  {activeChatMentor.initials}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">{activeChatMentor.name}</h3>
                  <p className="text-[11px] text-cyan-300">
                    {activeChatMentor.role} @ {activeChatMentor.company}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const m = activeChatMentor;
                    setActiveChatMentor(null);
                    handleOpenBooking(m);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-[11px] font-bold text-cyan-300 flex items-center gap-1"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>Book 1:1 Call</span>
                </button>
                <button
                  type="button"
                  aria-label="Close chat"
                  onClick={() => setActiveChatMentor(null)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {activeChatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] p-3 rounded-2xl text-xs leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-cyan-500 text-slate-950 font-medium rounded-br-sm'
                        : 'bg-white/5 border border-white/10 text-slate-200 rounded-bl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1 font-mono">
                    {msg.sender === 'mentor' ? `${activeChatMentor.name}${msg.source ? ` • ${msg.source}` : ''}` : 'You'} • {msg.timestamp}
                  </span>
                </div>
              ))}

              {isSendingChat && (
                <div className="flex items-center gap-2 text-xs text-cyan-300">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{activeChatMentor.name} is typing...</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Doubt Suggestions */}
            {chatSuggestions.length > 0 && (
              <div className="px-4 py-2 border-t border-white/5 flex flex-wrap gap-1.5 bg-black/20">
                {chatSuggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={isSendingChat}
                    onClick={() => handleSendMessage(s)}
                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-cyan-500/15 border border-white/10 text-[11px] text-slate-300 hover:text-cyan-200 transition-colors"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {/* Chat Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="p-3 border-t border-white/10 bg-[#0d1529] flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={`Ask ${activeChatMentor.name} any interview or role doubt...`}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
              <button
                type="submit"
                disabled={isSendingChat || !chatInput.trim()}
                aria-label="Send message"
                className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-black text-xs flex items-center gap-1.5 transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: BOOK 1:1 FACE-TO-FACE MEETING */}
      {bookingMentor && (
        <div
          role="dialog"
          aria-label={`Schedule 1:1 Meeting with ${bookingMentor.name}`}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmBooking}
            className="w-full max-w-lg rounded-2xl bg-[#090f1d] border border-cyan-500/40 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Video className="w-4 h-4 text-cyan-400" />
                  <span>Book 1:1 Face-to-Face Meeting</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  With {bookingMentor.name} ({bookingMentor.role} @ {bookingMentor.company})
                </p>
              </div>
              <button
                type="button"
                aria-label="Close booking modal"
                onClick={() => setBookingMentor(null)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {bookingError && (
              <div role="alert" className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                {bookingError}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="meeting-type" className="text-[11px] font-mono text-slate-400 uppercase block">
                Session Format
              </label>
              <select
                id="meeting-type"
                value={selectedMeetingType}
                onChange={(e) => setSelectedMeetingType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-white focus:outline-none focus:border-cyan-500"
              >
                {MEETING_TYPES.map((type) => (
                  <option key={type} value={type} className="bg-[#090f1d]">
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-mono text-slate-400 uppercase block">
                Choose Available Slot
              </span>
              <div className="flex flex-wrap gap-2">
                {(bookingMentor.availableSlots || []).map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all ${
                      selectedSlot === slot
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    <span>{slot}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="meeting-agenda" className="text-[11px] font-mono text-slate-400 uppercase block">
                Your Doubts / Interview Agenda
              </label>
              <textarea
                id="meeting-agenda"
                rows={3}
                value={bookingAgenda}
                onChange={(e) => {
                  setBookingAgenda(e.target.value);
                  if (bookingError) setBookingError('');
                }}
                placeholder={`What doubts do you want to discuss for ${bookingMentor.company} (${bookingMentor.role})?`}
                className="w-full p-3.5 rounded-xl bg-black/40 border border-white/10 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBookingMentor(null)}
                className="px-4 py-2 rounded-xl bg-white/5 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-slate-950 font-black text-xs sm:text-sm"
              >
                Confirm 1:1 Meeting
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: LIVE FACE-TO-FACE VIDEO MEETING ROOM */}
      {activeCallMeeting && activeCallMentorObj && (
        <div
          role="dialog"
          aria-label="Face-to-Face Mentor Call Room"
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="w-full max-w-4xl rounded-2xl bg-[#070c17] border border-emerald-500/40 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Call Header */}
            <div className="px-5 py-3.5 bg-[#0b1324] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <div>
                  <h3 className="text-sm font-bold text-white">
                    1:1 Face-to-Face Session • {activeCallMentorObj.name} ({activeCallMentorObj.company})
                  </h3>
                  <p className="text-[11px] text-slate-400">{activeCallMeeting.type}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/10 font-mono text-xs text-emerald-300">
                  {formatCallDuration(callSeconds)}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyMeetingLink(activeCallMeeting)}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy Link</span>
                </button>
              </div>
            </div>

            {/* Video Stage + Live Side Chat */}
            <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-hidden">
              {/* Video Tiles */}
              <div className="lg:col-span-7 p-4 space-y-3 flex flex-col justify-between bg-black/30">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                  {/* Mentor Tile */}
                  <div className="rounded-2xl bg-gradient-to-br from-[#0e1930] to-[#080f1e] border border-cyan-500/30 p-5 flex flex-col items-center justify-center text-center space-y-3 min-h-[200px]">
                    <div className="w-16 h-16 rounded-full bg-cyan-500/20 border-2 border-cyan-400 flex items-center justify-center text-xl font-black text-white shadow-lg shadow-cyan-500/20">
                      {activeCallMentorObj.initials}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">{activeCallMentorObj.name}</p>
                      <p className="text-[11px] text-cyan-300">
                        {activeCallMentorObj.role} @ {activeCallMentorObj.company}
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono text-emerald-300">
                      Mentor Connected
                    </span>
                  </div>

                  {/* Applicant / User Tile */}
                  <div className="rounded-2xl bg-[#090f1d] border border-white/10 p-4 flex flex-col items-center justify-center text-center relative overflow-hidden min-h-[200px]">
                    {isCameraOn && mediaStreamRef.current ? (
                      <video
                        ref={localVideoRef}
                        autoPlay
                        muted
                        playsInline
                        className="w-full h-full object-cover rounded-xl"
                      />
                    ) : (
                      <div className="space-y-2">
                        <div className="w-14 h-14 mx-auto rounded-full bg-violet-500/20 border border-violet-400 flex items-center justify-center text-lg font-black text-white">
                          {candidateName.slice(0, 2).toUpperCase()}
                        </div>
                        <p className="text-xs font-bold text-white">{candidateName} (You)</p>
                        <p className="text-[11px] text-slate-400">
                          {cameraNotice || (isCameraOn ? 'Camera Preview Active' : 'Camera Off — Click Camera below')}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Agenda Strip */}
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-xs text-slate-300">
                  <strong className="text-cyan-300">Agenda:</strong> {activeCallMeeting.agenda}
                </div>

                {/* Call Controls */}
                <div className="flex items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsMicOn((prev) => !prev)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                      isMicOn
                        ? 'bg-white/10 border-white/20 text-white'
                        : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                    }`}
                  >
                    {isMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                    <span>{isMicOn ? 'Mute' : 'Unmute'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleCamera}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                      isCameraOn
                        ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-200'
                        : 'bg-white/10 border-white/20 text-white'
                    }`}
                  >
                    {isCameraOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                    <span>{isCameraOn ? 'Stop Video' : 'Start Video'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleEndCall}
                    className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-black flex items-center gap-1.5"
                  >
                    <PhoneOff className="w-4 h-4" />
                    <span>End Meeting</span>
                  </button>
                </div>
              </div>

              {/* In-Call Live Chat */}
              <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col bg-[#090f1d] max-h-[340px] lg:max-h-none">
                <div className="px-4 py-2.5 border-b border-white/10 text-xs font-mono font-bold text-slate-300 flex items-center gap-2">
                  <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
                  <span>In-Call Doubt Chat</span>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                  {(chatsByMentor[activeCallMentorObj.id] || []).map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[90%] px-3 py-2 rounded-xl text-xs ${
                          msg.sender === 'user'
                            ? 'bg-cyan-500 text-slate-950 font-medium'
                            : 'bg-white/5 border border-white/10 text-slate-200'
                        }`}
                      >
                        {msg.text}
                      </div>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendMessage(null, activeCallMentorObj);
                  }}
                  className="p-2.5 border-t border-white/10 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type a quick question during the call..."
                    className="flex-1 px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-xs text-white focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="submit"
                    disabled={isSendingChat || !chatInput.trim()}
                    className="px-3 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs"
                  >
                    Send
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
