import React, { useEffect, useMemo, useRef, useState } from "react";
import { adminAuthHeaders } from "../../adminApi";
import { 
  ChevronLeft, 
  Clock, 
  Tag, 
  Plus, 
  Trash2, 
  UploadCloud, 
  CheckCircle, 
  Search, 
  LocateFixed,
  Filter, 
  ArrowUp, 
  ArrowDown, 
  Edit3, 
  PlusCircle, 
  X, 
  HelpCircle,
  FileSpreadsheet,
  AlertCircle,
  RefreshCw,
  Check
} from "lucide-react";
import { QuestionSet, Question } from "../../types";
import RichTextEditor from "../RichTextEditor";


interface EditSetOverlayProps {
  activeEditSet: QuestionSet;
  setActiveEditSet: (set: QuestionSet | null) => void;
  allSets: QuestionSet[];
  onSaveSets: React.Dispatch<React.SetStateAction<QuestionSet[]>>;
  independentQuestions: Question[];
  onSaveIndependentQuestions: React.Dispatch<React.SetStateAction<Question[]>>;
  dbExams?: any[];
  dbSubjects?: any[];
  dbTopics?: any[];
  setMessage: (msg: string) => void;
  handleOpenCSVEditorForSet?: (set: QuestionSet) => void;
  askConfirmation: (title: string, msg: string, onConfirm: () => void, onCancel?: () => void) => void;
  triggerNotification: (msg: string) => void;
}

// Global Helper to parse CSV
function parseCSV(text: string): { rows: string[][]; headerHasId?: boolean } {
  const lines = text.split(/\r?\n/);
  const result: string[][] = [];
  let headerHasId: boolean | undefined;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const row: string[] = [];
    let insideQuote = false;
    let entry = "";

    for (let j = 0; j < line.length; j++) {
      const char = line[j];
      if (char === '"') {
        insideQuote = !insideQuote;
      } else if (char === ',' && !insideQuote) {
        row.push(entry.trim());
        entry = "";
      } else {
        entry += char;
      }
    }
    row.push(entry.trim());

    // Recognize the optional ID column when the CSV includes headers.
    if (i === 0 && row.some(col => {
      const lower = col.toLowerCase();
      return lower.includes("question") || lower.includes("explanation") || lower.includes("option") || lower.includes("correct");
    })) {
      headerHasId = /^(?:id|qid|question[ _-]?id)$/i.test(row[0]);
      continue;
    }

    result.push(row);
  }
  return { rows: result, headerHasId };
}

const extractQuestionsFromCSV = (text: string): Question[] => {
  const { rows, headerHasId } = parseCSV(text);
  return rows.map((row, index) => {
    const isTenColumn = headerHasId ?? (row.length >= 9);
    
    const id = isTenColumn ? (row[0] || "").trim() : `q-csv-${Date.now()}-${index}`;
    const questionText = isTenColumn ? (row[1] || "") : (row[0] || `MCQ Question ${index + 1}`);
    const optA = isTenColumn ? (row[2] || "") : (row[1] || "");
    const optB = isTenColumn ? (row[3] || "") : (row[2] || "");
    const optC = isTenColumn ? (row[4] || "") : (row[3] || "");
    const optD = isTenColumn ? (row[5] || "") : (row[4] || "");
    
    const correctStr = (isTenColumn ? (row[6] || "0") : (row[5] || "0")).trim().toLowerCase();
    let correctOptionIndex = 0;
    if (correctStr === "a" || correctStr === "0" || correctStr.includes("option a") || correctStr.includes("option 1")) {
      correctOptionIndex = 0;
    } else if (correctStr === "b" || correctStr === "1" || correctStr.includes("option b") || correctStr.includes("option 2")) {
      correctOptionIndex = 1;
    } else if (correctStr === "c" || correctStr === "2" || correctStr.includes("option c") || correctStr.includes("option 3")) {
      correctOptionIndex = 2;
    } else if (correctStr === "d" || correctStr === "3" || correctStr.includes("option d") || correctStr.includes("option 4")) {
      correctOptionIndex = 3;
    } else {
      const num = parseInt(correctStr);
      if (!isNaN(num) && num >= 0 && num < 4) {
        correctOptionIndex = num;
      }
    }

    const explanation = isTenColumn ? (row[7] || "No explanation provided.") : (row[6] || "No explanation provided.");
    const subject = isTenColumn ? (row[8] ? row[8].trim() : "") : (row[7] ? row[7].trim() : "");
    const topic = isTenColumn ? (row[9] ? row[9].trim() : "") : (row[8] ? row[8].trim() : "");

    return {
      id: id || `q-csv-${Date.now()}-${index}`,
      questionText,
      options: [optA, optB, optC, optD],
      correctOptionIndex,
      explanation,
      subject,
      topic
    };
  });
};

const draftCsvPrefix = "csv-draft-";

function isDatabaseId(id: string) {
  return /^[1-9]\d*$/.test(id);
}

function toImportPayload(question: Question) {
  return {
    questionText: question.questionText,
    explanation: question.explanation,
    subjectName: question.subject || "General",
    topicName: question.topic || "General",
    options: question.options.map((option, index) => ({
      optionText: option || `Option ${index + 1}`,
      isCorrect: index === question.correctOptionIndex,
      optionIndex: index
    })),
    sourceReference: ""
  };
}

function fromDatabaseQuestion(question: any): Question {
  const options = [...(question.options || [])].sort((a, b) => a.option_index - b.option_index);
  const correctIndex = options.findIndex(option => option.is_correct === true || option.is_correct === 1 || option.is_correct === "1");
  return {
    id: String(question.id),
    questionText: question.question_text || question.questionText || "",
    options: options.map(option => option.option_text || ""),
    correctOptionIndex: correctIndex >= 0 ? correctIndex : 0,
    explanation: question.explanation || "",
    subject: question.subject?.name || question.subject || "",
    topic: question.topic?.name || question.topic || ""
  };
}

function apiErrorMessage(data: any, fallback: string) {
  const message = data?.message || fallback;
  const details = Object.values(data?.errors || {}).flat().filter(detail => typeof detail === "string" && detail !== message);
  return [message, ...details].join("\n");
}

export const EditSetOverlay: React.FC<EditSetOverlayProps> = ({
  activeEditSet,
  setActiveEditSet,
  allSets,
  onSaveSets,
  independentQuestions,
  onSaveIndependentQuestions,
  dbExams = [],
  dbSubjects = [],
  dbTopics = [],
  setMessage,
  askConfirmation,
  triggerNotification
}) => {
  // Collapsible metadata config section state
  const [showConfig, setShowConfig] = useState(true);

  // Pool Filters & Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [selectedTopic, setSelectedTopic] = useState("all");
  const [poolLocation, setPoolLocation] = useState<{ question: Question } | null>(null);
  const locatedCard = useRef<HTMLDivElement>(null);

  // Inline Question Creation / Editing Form States
  const [isEditingQuestion, setIsEditingQuestion] = useState<Question | null>(null);
  const [isCreatingQuestion, setIsCreatingQuestion] = useState(false);
  const [isSavingQuestion, setIsSavingQuestion] = useState(false);
  const [questionModalError, setQuestionModalError] = useState("");
  const isQuestionModalOpen = Boolean(isCreatingQuestion || isEditingQuestion);

  useEffect(() => {
    if (!isQuestionModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSavingQuestion) {
        setIsEditingQuestion(null);
        setIsCreatingQuestion(false);
        setQuestionModalError("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isQuestionModalOpen, isSavingQuestion]);
  const [questionForm, setQuestionForm] = useState({
    id: "",
    questionText: "",
    options: ["", "", "", ""],
    correctOptionIndex: 0,
    explanation: "",
    subject: "",
    topic: ""
  });

  // Track whether we're loading questions from DB for this set
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [operation, setOperation] = useState<"saving" | "importing" | null>(null);
  const stagedQuestionSequence = useRef(0);
  const isNewSet = !isDatabaseId(activeEditSet.id);


  // Ensure examType is valid against dbExams to prevent publish errors
  React.useEffect(() => {
    if (dbExams && dbExams.length > 0) {
      const isValid = dbExams.some((e: any) => (e.slug || e.code || String(e.id)) === activeEditSet.examType);
      if (!isValid) {
        const firstExamValue = dbExams[0].slug || dbExams[0].id;
        setActiveEditSet({ ...activeEditSet, examType: String(firstExamValue) });
      }
    }
  }, [dbExams, activeEditSet.examType, activeEditSet.id]);

  // Draft IDs are only used in the browser. Only saved papers have a questions endpoint.
  React.useEffect(() => {
    if (isNewSet || activeEditSet.questions.length > 0) return;

    const controller = new AbortController();
    setIsLoadingQuestions(true);
    fetch(`/api/question-sets/${activeEditSet.id}`, {
      headers: { Accept: "application/json" },
      signal: controller.signal
    })
      .then(async response => {
        if (!response.ok) throw new Error("Could not load questions for this set.");
        const data = await response.json();
        if (Array.isArray(data.set?.questions) && !controller.signal.aborted) {
          setActiveEditSet({ ...activeEditSet, questions: data.set.questions.map(fromDatabaseQuestion) });
        }
      })
      .catch(error => {
        if (!controller.signal.aborted) console.error(error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingQuestions(false);
      });
    return () => controller.abort();
  }, [activeEditSet.id]);

  // Calculate dynamic topics from the database based on the selected subject
  const availableTopics = useMemo(() => {
    if (!dbTopics) return [];
    if (selectedSubject === "all") {
      return Array.from(new Set(dbTopics.map(t => t.name)));
    }
    const subjectObj = dbSubjects?.find(s => s.name === selectedSubject);
    if (!subjectObj) return [];
    
    // Topics have a subject_id field (UUID) that matches the subject's id/uuid
    const filtered = dbTopics.filter(t => t.subject_id === (subjectObj.uuid || subjectObj.id));
    return Array.from(new Set(filtered.map(t => t.name)));
  }, [dbTopics, dbSubjects, selectedSubject]);

  // Keep the located question visible alongside the current search results.
  const filteredPool = useMemo(() => {
    const matches = independentQuestions.filter(q => {
      const matchesSearch = q.questionText.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            q.id.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesSubject = selectedSubject === "all" || q.subject === selectedSubject;
      const matchesTopic = selectedTopic === "all" || q.topic === selectedTopic;
      return matchesSearch && matchesSubject && matchesTopic;
    });
    const located = poolLocation?.question;
    if (located && !matches.some(question => question.id === located.id)) {
      return [independentQuestions.find(question => question.id === located.id) ?? located, ...matches];
    }
    return matches;
  }, [independentQuestions, searchQuery, selectedSubject, selectedTopic, poolLocation]);

  React.useEffect(() => {
    if (!poolLocation || !locatedCard.current) return;

    const card = locatedCard.current;
    card.focus({ preventScroll: true });
    card.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
    });
  }, [poolLocation]);

  const locateInPool = (question: Question) => {
    if (question.id.startsWith(draftCsvPrefix)) {
      triggerNotification("Publish the set to find this CSV question in the Global Question Pool.");
      return;
    }
    if (!isDatabaseId(question.id) && !independentQuestions.some(item => item.id === question.id)) {
      triggerNotification("No matching question found in the Global Question Pool.");
      return;
    }
    setPoolLocation({ question });
  };

  // Metadata Updates
  const handleUpdateEditSetField = (field: keyof QuestionSet, value: any) => {
    setActiveEditSet({
      ...activeEditSet,
      [field]: value
    });
  };

  // Reordering set questions
  const moveQuestion = (index: number, direction: "up" | "down") => {
    const questions = [...activeEditSet.questions];
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= questions.length) return;

    // Swap
    const temp = questions[index];
    questions[index] = questions[targetIdx];
    questions[targetIdx] = temp;

    setActiveEditSet({
      ...activeEditSet,
      questions
    });
  };

  // Set Operations: Add Question from Pool
  const handleAddQuestionToSet = (q: Question) => {
    // Check if already in the set
    if (activeEditSet.questions.some(item => item.id === q.id)) {
      triggerNotification("Question is already in this set!");
      return;
    }
    setActiveEditSet({
      ...activeEditSet,
      questions: [...activeEditSet.questions, q]
    });
  };

  // Set Operations: Remove Question connection (does not delete from global pool)
  const handleRemoveQuestionFromSet = (qId: string) => {
    setActiveEditSet({
      ...activeEditSet,
      questions: activeEditSet.questions.filter(q => q.id !== qId)
    });
  };

  // Set Operations: Clear All questions
  const handleClearAllSetQuestions = () => {
    askConfirmation(
      "Clear All Questions from Set",
      "Are you sure you want to remove all questions from this set? This will not delete the questions from the global pool.",
      () => {
        setActiveEditSet({
          ...activeEditSet,
          questions: []
        });
      }
    );
  };

  // File Uploads: Import CSV to pool
  const handleCSVImportToPool = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = "";
    if (!file || operation) return;

    setOperation("importing");
    setMessage("");
    const imported: Question[] = [];
    try {
      const parsed = extractQuestionsFromCSV(await file.text());
      if (parsed.length === 0) {
        alert("Parsed 0 questions. Please check the CSV format.");
        return;
      }

      setMessage(`Importing ${parsed.length} questions to the database…`);
      for (const question of parsed) {
        const res = await fetch("/api/question-import", {
          method: "POST",
          headers: adminAuthHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify(toImportPayload(question))
        });
        const data = await res.json();
        if (!res.ok || !data.status) throw new Error(apiErrorMessage(data, "Could not import this question."));
        imported.push(fromDatabaseQuestion(data.question));
      }

      triggerNotification(`Imported ${imported.length} questions to the global pool.`);
    } catch (error) {
      setMessage("");
      alert(error instanceof Error ? error.message : "Could not import questions.");
    } finally {
      addImportedToPool(imported);
      setOperation(null);
    }
  };

  const addImportedToPool = (questions: Question[]) => {
    if (questions.length === 0) return;
    onSaveIndependentQuestions(current => {
      const existingIds = new Set(current.map(question => question.id));
      return [...current, ...questions.filter(question => !existingIds.has(question.id))];
    });
  };

  const handleCSVImportToSet = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = "";
    if (!file || operation || isLoadingQuestions) return;

    setOperation("importing");
    setMessage("");
    try {
      const parsed = extractQuestionsFromCSV(await file.text());
      if (parsed.length === 0) {
        alert("Parsed 0 questions. Please check the CSV format.");
        return;
      }

      if (isNewSet) {
        const staged = parsed.map(question => ({
          ...question,
          id: `${draftCsvPrefix}${++stagedQuestionSequence.current}`
        }));
        setActiveEditSet({ ...activeEditSet, questions: [...activeEditSet.questions, ...staged] });
        triggerNotification(`Added ${staged.length} CSV questions to the draft. Save & Publish Set to import them.`);
        return;
      }

      setMessage("Importing questions to the saved set…");
      const response = await fetch(`/api/question-sets/${activeEditSet.id}/import`, {
        method: "POST",
        headers: adminAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ questions: parsed.map(toImportPayload) })
      });
      const data = await response.json();
      if (!response.ok || !data.status) throw new Error(apiErrorMessage(data, "Failed to import questions."));
      const imported: Question[] = data.questions.map(fromDatabaseQuestion);
      addImportedToPool(imported);
      setActiveEditSet({ ...activeEditSet, questions: [...activeEditSet.questions, ...imported] });

      onSaveSets(current => current.map(set => set.id === activeEditSet.id ? {
        ...set,
        questionCount: data.questions_count ?? (set.questionCount ?? set.questions.length) + imported.length,
        questions: set.questions.length > 0 ? [...set.questions, ...imported] : set.questions
      } : set));
      triggerNotification(`Imported ${imported.length} questions to the set.`);
    } catch (error) {
      setMessage("");
      alert(error instanceof Error ? error.message : "Could not import questions from the CSV.");
    } finally {
      setOperation(null);
    }
  };

  // Inline forms: Handle Save/Create Question in Pool
  const handleSaveQuestionForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingQuestion) return;
    if (!questionForm.questionText.trim()) {
      setQuestionModalError("Question stem is required.");
      return;
    }

    // Resolve subject and topic IDs based on names
    const subjectName = questionForm.subject || "Physics";
    const topicName = questionForm.topic || "General";

    const payload = {
      questionText: questionForm.questionText,
      explanation: questionForm.explanation,
      subjectName,
      topicName,
      options: questionForm.options.map((opt, idx) => ({
        optionText: opt || `Option ${idx + 1}`,
        isCorrect: idx === questionForm.correctOptionIndex,
        optionIndex: idx
      })),
      sourceReference: ""
    };

    try {
      setIsSavingQuestion(true);
      setQuestionModalError("");
      setMessage(`${isEditingQuestion ? "Updating" : "Creating"} question...`);
      let res: Response;
      
      // If we are editing and it has a numeric ID (DB ID)
      if (isEditingQuestion && !String(questionForm.id).startsWith("q-pool-") && !String(questionForm.id).startsWith("parsed-")) {
        res = await fetch(`/api/questions/${questionForm.id}`, {
          method: "PUT",
          headers: adminAuthHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify(payload)
        });
      } else {
        // Creating a new question
        res = await fetch("/api/question-import", {
          method: "POST",
          headers: adminAuthHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify(payload)
        });
      }

      const data = await res.json().catch(() => null);
      
      if (res.ok && data?.status) {
        const dbQ = data.question;
        const correctIndex = dbQ.options.findIndex((o: any) => o.is_correct || o.is_correct === 1 || o.is_correct === true);
        const finalQuestion: Question = {
          id: String(dbQ.id),
          questionText: dbQ.question_text,
          options: dbQ.options.sort((a: any, b: any) => a.option_index - b.option_index).map((o: any) => o.option_text),
          correctOptionIndex: correctIndex !== -1 ? correctIndex : 0,
          explanation: dbQ.explanation || "",
          subject: dbQ.subject?.name || "",
          topic: dbQ.topic?.name || ""
        };

        if (isEditingQuestion) {
          // Save changes globally in pool
          const updatedPool = independentQuestions.map(q => q.id === (questionForm.id || finalQuestion.id) ? finalQuestion : q);
          onSaveIndependentQuestions(updatedPool);

          // Also update inside the active edit set if it's currently selected
          const updatedSetQs = activeEditSet.questions.map(q => q.id === (questionForm.id || finalQuestion.id) ? finalQuestion : q);
          setActiveEditSet({
            ...activeEditSet,
            questions: updatedSetQs
          });

          triggerNotification("Question updated in database!");
        } else {
          // Add brand new question to pool
          onSaveIndependentQuestions([...independentQuestions, finalQuestion]);

          // Automatically add it to the active set too
          setActiveEditSet({
            ...activeEditSet,
            questions: [...activeEditSet.questions, finalQuestion]
          });

          triggerNotification("New question created in database and added to set!");
        }

        setMessage("");
        // Reset Form
        setIsEditingQuestion(null);
        setIsCreatingQuestion(false);
        setQuestionModalError("");
      } else {
        setQuestionModalError(data?.message || `Failed to save question (${res.status}).`);
        setMessage("");
      }
    } catch (err) {
      console.error(err);
      setQuestionModalError("Could not reach the server to save this question. Please try again.");
      setMessage("");
    } finally {
      setIsSavingQuestion(false);
    }
  };

  // Edit Button Click Action
  const handleOpenEditQuestion = (q: Question) => {
    setQuestionModalError("");
    setIsEditingQuestion(q);
    setQuestionForm({
      id: q.id,
      questionText: q.questionText,
      options: [...q.options],
      correctOptionIndex: q.correctOptionIndex,
      explanation: q.explanation || "",
      subject: q.subject || "Physics",
      topic: q.topic || "General"
    });
  };

  // Create Button Click Action
  const handleOpenCreateQuestion = () => {
    setQuestionModalError("");
    setIsCreatingQuestion(true);
    setIsEditingQuestion(null);
    setQuestionForm({
      id: `q-pool-${Date.now()}`,
      questionText: "",
      options: ["", "", "", ""],
      correctOptionIndex: 0,
      explanation: "",
      subject: selectedSubject !== "all" ? selectedSubject : "Physics",
      topic: selectedTopic !== "all" ? selectedTopic : "General"
    });
  };

  const handleSaveActiveEditSet = async () => {
    if (operation || isLoadingQuestions) return;
    if (!activeEditSet.title.trim()) {
      alert("Please provide a set title.");
      return;
    }

    const linkedExam = dbExams.find(
      exam => (exam.slug || exam.code || String(exam.id)) === activeEditSet.examType
    );
    if (!linkedExam) {
      alert(`Could not resolve exam for type "${activeEditSet.examType}". Please ensure exams are configured in the Exams tab.`);
      return;
    }

    const csvQuestions: ReturnType<typeof toImportPayload>[] = [];
    const questionIds: (string | null)[] = [];
    for (const question of activeEditSet.questions) {
      if (isDatabaseId(question.id)) {
        questionIds.push(question.id);
      } else if (isNewSet && question.id.startsWith(draftCsvPrefix)) {
        csvQuestions.push(toImportPayload(question));
        questionIds.push(null);
      }
    }

    const payload = {
      exam_id: linkedExam.id,
      title: activeEditSet.title,
      type: activeEditSet.type || "mock-test",
      is_free: activeEditSet.isFree ? 1 : 0,
      price: activeEditSet.price || 0,
      year_or_date: activeEditSet.yearOrDate || "",
      duration_minutes: activeEditSet.durationMinutes || 60,
      correct_marks: activeEditSet.correctMarks ?? 1,
      incorrect_marks: activeEditSet.incorrectMarks ?? 0,
      province: activeEditSet.province || "all",
      question_ids: questionIds,
      ...(csvQuestions.length > 0 && { questions: csvQuestions })
    };

    setOperation("saving");
    setMessage("Saving question set to the database…");
    try {
      const response = await fetch(isNewSet ? "/api/question-sets" : `/api/question-sets/${activeEditSet.id}`, {
        method: isNewSet ? "POST" : "PUT",
        headers: adminAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok || !data.status || !data.set?.id) {
        throw new Error(apiErrorMessage(data, "Failed to save question set."));
      }

      const savedSet: QuestionSet = {
        ...activeEditSet,
        id: String(data.set.id),
        exam_id: data.set.exam_id,
        questionCount: data.set.questions.length,
        questions: isNewSet ? data.set.questions.map(fromDatabaseQuestion) : activeEditSet.questions
      };
      if (csvQuestions.length > 0) {
        const importedIds = new Set(data.imported_question_ids.map(String));
        addImportedToPool(savedSet.questions.filter(question => importedIds.has(question.id)));
      }

      onSaveSets(current => isNewSet
        ? [...current, savedSet]
        : current.map(set => set.id === savedSet.id ? savedSet : set));
      setActiveEditSet(null);
      triggerNotification("Question set saved to database!");
    } catch (error) {
      setMessage("");
      alert(error instanceof Error ? error.message : "Could not save the question set.");
    } finally {
      setOperation(null);
    }
  };

  // Count how many sets use a specific question
  const countQuestionSetsUsage = (qId: string) => {
    return allSets.filter(s => s.questions.some(item => item.id === qId)).length;
  };

  return (
    <fieldset disabled={operation !== null} className="min-w-0 space-y-6 w-full text-slate-100 font-sans flex flex-col h-auto lg:h-[calc(100vh-140px)] pb-8 lg:pb-0">
      
      {/* Editor Title Banner */}
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4 shadow-lg shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveEditSet(null)}
            className="text-slate-400 hover:text-white p-2 bg-slate-955 hover:bg-slate-800 rounded-xl border border-slate-800 cursor-pointer shrink-0 transition-colors flex items-center justify-center"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <span className="text-violet-400 font-bold text-[10px] tracking-wider uppercase block mb-0.5">
              Set Builder Control Room
            </span>
            <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-violet-400" />
              {activeEditSet.title || "Untitled Question Set"}
            </h2>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setShowConfig(!showConfig)}
            className="bg-slate-800 hover:bg-slate-750 text-slate-300 font-bold text-xs px-4 py-2 rounded-xl transition-all border border-slate-700 cursor-pointer"
          >
            {showConfig ? "Hide Settings" : "Configure Set Metadata"}
          </button>
          <button
            onClick={handleSaveActiveEditSet}
            disabled={isLoadingQuestions}
            className="admin-button-success font-black text-xs px-5 py-2 rounded-xl transition-all cursor-pointer shadow-lg shadow-emerald-500/10 flex items-center gap-1.5"
          >
            <CheckCircle className="w-4 h-4" />
            {operation === "saving" ? "Saving…" : "Save & Publish Set"}
          </button>
        </div>
      </div>

      {/* Set Configuration Metadata Panel */}
      {showConfig && (
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-4 shadow-lg shrink-0 animate-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              ⚙️ Set Parameter Controls
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Set Title</label>
              <input
                type="text"
                value={activeEditSet.title}
                onChange={(e) => handleUpdateEditSetField("title", e.target.value)}
                placeholder="e.g. MEC-UG Anatomy Drill"
                className="w-full bg-slate-955 border border-slate-800 rounded-xl py-2 px-3 text-white text-xs focus:outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Target Board Exam</label>
              <select
                value={activeEditSet.examType}
                onChange={(e) => handleUpdateEditSetField("examType", e.target.value)}
                className="w-full bg-slate-955 border border-slate-800 rounded-xl py-2 px-2 text-white text-xs focus:outline-none focus:border-violet-500 cursor-pointer font-sans"
              >
                {dbExams && dbExams.length > 0 ? (
                  dbExams.map(exam => (
                    <option key={exam.id || exam.slug} value={exam.slug || exam.id}>{exam.name}</option>
                  ))
                ) : (
                  <>
                    <option value="mec-ug">MEC-UG (Undergraduate)</option>
                    <option value="mec-pg">MEC-PG (Postgraduate)</option>
                    <option value="nmcle">NMCLE (Licensing Board)</option>
                    <option value="ku-mcq">KU MCQ (Entrance)</option>
                    <option value="loksewa">Loksewa (Medical Officer)</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Exam Type</label>
              <select
                value={activeEditSet.type}
                onChange={(e) => handleUpdateEditSetField("type", e.target.value)}
                className="w-full bg-slate-955 border border-slate-800 rounded-xl py-2 px-2 text-white text-xs focus:outline-none focus:border-violet-500 cursor-pointer font-sans"
              >
                <option value="mock-test">Mock Test Arena</option>
                <option value="past-year">Past Board Paper</option>
              </select>
            </div>

            <div>
              <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Timer (minutes)</label>
              <input
                type="number"
                value={activeEditSet.durationMinutes}
                onChange={(e) => handleUpdateEditSetField("durationMinutes", parseInt(e.target.value) || 5)}
                className="w-full bg-slate-955 border border-slate-800 rounded-xl py-2 px-3 text-white text-xs focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Price (NPR)</label>
              <input
                type="number"
                disabled={activeEditSet.isFree}
                value={activeEditSet.price}
                onChange={(e) => handleUpdateEditSetField("price", parseInt(e.target.value) || 0)}
                className="w-full bg-slate-955 border border-slate-800 rounded-xl py-2 px-3 text-white text-xs focus:outline-none focus:border-violet-500 disabled:opacity-30"
              />
            </div>

            <div>
              <label className="block text-[9px] font-bold text-amber-400 uppercase tracking-wider mb-1">Correct Mark (+)</label>
              <input
                type="number"
                step="0.1"
                value={activeEditSet.correctMarks ?? 1}
                onChange={(e) => handleUpdateEditSetField("correctMarks", parseFloat(e.target.value) || 1)}
                className="w-full bg-slate-955 border border-slate-800 rounded-xl py-2 px-3 text-white text-xs focus:outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="block text-[9px] font-bold text-red-400 uppercase tracking-wider mb-1">Incorrect Penalty (-)</label>
              <input
                type="number"
                step="0.05"
                value={activeEditSet.incorrectMarks ?? 0}
                onChange={(e) => handleUpdateEditSetField("incorrectMarks", parseFloat(e.target.value) >= 0 ? parseFloat(e.target.value) : 0)}
                className="w-full bg-slate-955 border border-slate-800 rounded-xl py-2 px-3 text-white text-xs focus:outline-none focus:border-violet-500"
              />
            </div>

            <div className="flex items-center gap-2 pt-4">
              <input
                type="checkbox"
                id="edit-is-free"
                checked={activeEditSet.isFree}
                onChange={(e) => {
                  const free = e.target.checked;
                  setActiveEditSet({
                    ...activeEditSet,
                    isFree: free,
                    price: free ? 0 : activeEditSet.price
                  });
                }}
                className="bg-slate-955 border border-slate-800 text-emerald-400 rounded focus:ring-0 w-4 h-4 cursor-pointer"
              />
              <label htmlFor="edit-is-free" className="text-xs font-semibold text-slate-300 cursor-pointer">
                Mark as Free Access
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Two-Panel Set Builder Section */}
      <div className="flex-1 flex flex-col lg:flex-row gap-6 overflow-y-auto lg:overflow-hidden min-h-0">
        
        {/* Left Column: Global Question Pool */}
        <div className="w-full lg:w-1/2 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col min-h-[400px] lg:min-h-0 shadow-lg shrink-0 lg:shrink">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 shrink-0">
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">🗂️ Global Question Pool</h3>
              <p className="text-[10px] text-slate-400 mt-0.5">Select and add standalone questions to this set</p>
            </div>
            
            <div className="flex gap-2">
              <input
                type="file"
                accept=".csv,.txt"
                id="pool-csv-uploader"
                onChange={handleCSVImportToPool}
                className="hidden"
              />
              <label
                htmlFor="pool-csv-uploader"
                className="bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700 font-bold text-[10px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all flex items-center gap-1 shrink-0"
                title="Bulk import questions to the pool without linking them to this set yet."
              >
                <UploadCloud className="w-3.5 h-3.5 text-violet-400" />
                <span>Import CSV to Pool</span>
              </label>

              <button
                type="button"
                onClick={handleOpenCreateQuestion}
                className="admin-button-primary font-bold text-[10px] px-2.5 py-1.5 rounded-lg flex items-center gap-1 transition-all shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Question</span>
              </button>
            </div>
          </div>

          {/* Filters & Search Row */}
          <div className="grid grid-cols-3 gap-2 py-3 shrink-0 border-b border-slate-800/40">
            <div className="relative col-span-1">
              <Search className="absolute left-2 top-2.5 w-3.5 h-3.5 text-slate-500" />
              <input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => {
                  setPoolLocation(null);
                  setSearchQuery(e.target.value);
                }}
                className="w-full bg-slate-955 border border-slate-800 rounded-lg pl-7 pr-2 py-1.5 text-xs text-white placeholder-slate-650 focus:outline-none focus:border-violet-500"
              />
            </div>
            
            <div>
              <select
                value={selectedSubject}
                onChange={(e) => {
                  setPoolLocation(null);
                  setSelectedSubject(e.target.value);
                  setSelectedTopic("all");
                }}
                className="w-full bg-slate-955 border border-slate-800 rounded-lg py-1.5 px-2 text-xs text-slate-300 focus:outline-none cursor-pointer font-sans"
              >
                <option value="all">📚 All Subjects</option>
                {dbSubjects && dbSubjects.length > 0 ? (
                  dbSubjects.map(sub => (
                    <option key={sub.id || sub.name} value={sub.name}>{sub.name}</option>
                  ))
                ) : (
                  <option value="" disabled>No subjects in database</option>
                )}
              </select>
            </div>

            <div>
              <select
                value={selectedTopic}
                onChange={(e) => {
                  setPoolLocation(null);
                  setSelectedTopic(e.target.value);
                }}
                className="w-full bg-slate-955 border border-slate-800 rounded-lg py-1.5 px-2 text-xs text-slate-300 focus:outline-none cursor-pointer font-sans"
              >
                <option value="all">🏷️ All Topics</option>
                {availableTopics.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Scrollable Questions list */}
          <div className="flex-1 overflow-y-auto pt-4 space-y-3 min-h-0 pr-1">
            {filteredPool.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-xs italic">
                No matching questions found in pool.
              </div>
            ) : (
              filteredPool.map(q => {
                const alreadyInSet = activeEditSet.questions.some(item => item.id === q.id);
                const isLocated = poolLocation?.question.id === q.id;
                const usageCount = countQuestionSetsUsage(q.id);

                return (
                  <div 
                    key={q.id}
                    ref={isLocated ? locatedCard : undefined}
                    tabIndex={isLocated ? -1 : undefined}
                    className={`p-3.5 rounded-xl border transition-all text-xs flex flex-col justify-between gap-3 ${
                      isLocated
                        ? "bg-violet-500/10 border-violet-500 ring-2 ring-inset ring-violet-500"
                        : alreadyInSet
                        ? "bg-slate-950/20 border-slate-800/80 opacity-60" 
                        : "bg-slate-955 border-slate-850/60 hover:border-slate-800"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 border-b border-slate-800/50 pb-1.5 mb-2">
                        <span className="font-bold text-violet-400 font-mono tracking-wide">{q.id}</span>
                        <div className="flex items-center gap-1.5">
                          {isLocated && <span className="text-[9px] font-semibold text-violet-400">Located question</span>}
                          <span className="text-[9px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-medium">
                            {q.subject} &gt; {q.topic || "General"}
                          </span>
                          <span className="text-[9px] bg-violet-500/10 text-violet-300 px-1.5 py-0.5 rounded font-extrabold" title="Cross-set membership count">
                            Used in {usageCount} Sets
                          </span>
                        </div>
                      </div>
                      <p className="text-slate-200 leading-relaxed font-sans">{q.questionText}</p>
                      
                      {/* Choices Grid */}
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mt-2.5 text-slate-400 text-[10px]">
                        {q.options.map((opt, optIdx) => (
                          <div key={optIdx} className="flex gap-1">
                            <span className={`font-black ${optIdx === q.correctOptionIndex ? "text-emerald-400" : "text-slate-500"}`}>
                              {String.fromCharCode(65 + optIdx)})
                            </span>
                            <span className="truncate">{opt}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex gap-2 justify-end border-t border-slate-800/50 pt-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenEditQuestion(q)}
                        className="bg-slate-800 hover:bg-slate-750 text-slate-350 px-2.5 py-1 rounded border border-slate-700 font-semibold text-[10px] cursor-pointer transition-colors"
                      >
                        Edit Globally
                      </button>
                      
                      {alreadyInSet ? (
                        <button
                          type="button"
                          onClick={() => handleRemoveQuestionFromSet(q.id)}
                          className="admin-button-danger px-3 py-1 rounded font-bold text-[10px] cursor-pointer transition-colors"
                        >
                          Remove from Set
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddQuestionToSet(q)}
                          className="admin-button-success px-3 py-1 rounded font-bold text-[10px] cursor-pointer transition-colors shadow"
                        >
                          Add to Set →
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Questions in Current Set */}
        <div className="w-full lg:w-1/2 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col min-h-[400px] lg:min-h-0 shadow-lg shrink-0 lg:shrink">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 shrink-0">
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">📋 Questions in this Set</h3>
              <p className="text-[10px] text-slate-400 mt-0.5">Active Sequence: <strong className="text-white text-xs">{activeEditSet.questions.length}</strong> Questions</p>
              {isNewSet && activeEditSet.questions.some(question => question.id.startsWith(draftCsvPrefix)) && (
                <p className="text-xs text-slate-400 mt-1">CSV questions will be imported when you publish this set.</p>
              )}
            </div>
            
            <div className="flex gap-2">
              <input
                type="file"
                accept=".csv,.txt"
                id="set-csv-uploader"
                disabled={isLoadingQuestions}
                onChange={handleCSVImportToSet}
                className="hidden"
              />
              <label
                htmlFor="set-csv-uploader"
                className="bg-emerald-600/10 hover:bg-emerald-600/25 border border-emerald-500/20 text-emerald-400 font-bold text-[10px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all flex items-center gap-1 shrink-0"
                title={isNewSet ? "Add CSV questions to the draft before publishing" : "Import and link questions to this set"}
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Import CSV to Set</span>
              </label>

              {activeEditSet.questions.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAllSetQuestions}
                  className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/25 font-bold text-[10px] px-2.5 py-1.5 rounded-lg cursor-pointer transition-all shrink-0"
                >
                  Clear All
                </button>
              )}
            </div>
          </div>

          {/* Scrollable ordered set list */}
          <div className="flex-1 overflow-y-auto pt-4 space-y-2.5 min-h-0 pr-1">
            {isLoadingQuestions ? (
              <div className="text-center py-20 border border-dashed border-slate-800 rounded-xl bg-slate-950/20">
                <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-xs text-slate-400 font-bold">Loading questions from database...</p>
                <p className="text-[10px] text-slate-500 mt-1">Fetching questions for this set</p>
              </div>
            ) : activeEditSet.questions.length === 0 ? (
              <div className="text-center py-20 border border-dashed border-slate-800 rounded-xl bg-slate-950/20 my-auto">
                <AlertCircle className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-xs text-slate-400">Set is empty.</p>
                <p className="text-[10px] text-slate-500 mt-1">Add items from the Global Pool on the left or upload a CSV file.</p>
              </div>
            ) : (
              activeEditSet.questions.map((q, index) => {
                return (
                  <div 
                    key={q.id} 
                    className="p-3 bg-slate-955 border border-slate-850 rounded-xl flex items-center justify-between gap-3 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => locateInPool(q)}
                      title="Show in Global Question Pool"
                      className="group flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-lg cursor-pointer"
                    >
                      <span className="sr-only">Show in Global Question Pool:</span>
                      {/* Sort Order Index */}
                      <span className="w-5 h-5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center font-bold text-[10px] text-violet-400 font-mono shrink-0">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold text-white truncate leading-tight font-sans group-hover:underline">{q.questionText}</span>
                        <span className="flex items-center gap-1.5 mt-1 text-[9px] text-slate-500 font-mono">
                          <span className="font-bold uppercase text-slate-400">
                            {q.id.startsWith(draftCsvPrefix) ? "CSV draft" : q.id}
                          </span>
                          <span>•</span>
                          <span className="uppercase text-violet-400">{q.subject}</span>
                        </span>
                      </span>
                      <LocateFixed aria-hidden="true" className="ml-auto size-4 shrink-0 text-violet-400" />
                    </button>

                    {/* Sorting & actions column */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveQuestion(index, "up")}
                        disabled={index === 0}
                        className="p-1.5 bg-slate-900 border border-slate-800 text-slate-400 hover:text-white rounded-lg disabled:opacity-20 cursor-pointer"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveQuestion(index, "down")}
                        disabled={index === activeEditSet.questions.length - 1}
                        className="p-1.5 bg-slate-900 border border-slate-800 text-slate-400 hover:text-white rounded-lg disabled:opacity-20 cursor-pointer"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveQuestionFromSet(q.id)}
                        className="p-1.5 bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 rounded-lg cursor-pointer transition-colors border border-rose-500/5"
                        title="Remove Connection from Set"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>

      {/* Global Question Creator / Editor Modal Popup Overlay */}
      {(isCreatingQuestion || isEditingQuestion) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSavingQuestion) {
              setIsEditingQuestion(null);
              setIsCreatingQuestion(false);
              setQuestionModalError("");
            }
          }}
        >
          <form
            onSubmit={handleSaveQuestionForm}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pool-question-modal-title"
            className="bg-slate-900 border border-slate-800 w-full max-w-3xl rounded-xl shadow-2xl text-slate-100 font-sans max-h-[90vh] flex flex-col overflow-hidden"
          >
            {/* Sticky Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-800 bg-slate-900 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-8 rounded-lg bg-violet-500/15 border border-violet-500/30 text-violet-300 flex items-center justify-center shrink-0">
                  {isEditingQuestion ? <Edit3 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 id="pool-question-modal-title" className="text-sm font-bold text-white leading-tight">
                      {isEditingQuestion ? "Edit Question" : "Create Question in Pool"}
                    </h3>
                    {isEditingQuestion && questionForm.id && (
                      <span className="text-[10px] font-mono text-slate-300 bg-slate-950 border border-slate-700 px-1.5 py-0.5 rounded">
                        ID: {questionForm.id}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {isEditingQuestion
                      ? "Changes update this question in the pool and current set."
                      : "Saves to the global question bank and attaches to this set."}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isSavingQuestion}
                onClick={() => {
                  setIsEditingQuestion(null);
                  setIsCreatingQuestion(false);
                  setQuestionModalError("");
                }}
                aria-label="Close modal"
                className="text-slate-400 hover:text-white p-1.5 hover:bg-slate-800 rounded-lg cursor-pointer transition-colors disabled:opacity-40 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5 text-xs">
              {questionModalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-rose-300"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{questionModalError}</span>
                </div>
              )}

              {/* Subject & Topic Tagging */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Subject <span className="text-rose-400">*</span>
                  </span>
                  <select
                    value={questionForm.subject}
                    onChange={(e) =>
                      setQuestionForm({
                        ...questionForm,
                        subject: e.target.value,
                        topic: ""
                      })
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg py-2.5 px-3 text-white text-xs focus:outline-none focus:border-violet-400 cursor-pointer transition-colors"
                    required
                  >
                    <option value="">Select subject…</option>
                    {dbSubjects && dbSubjects.length > 0 ? (
                      dbSubjects.map(sub => (
                        <option key={sub.id || sub.name} value={sub.name}>{sub.name}</option>
                      ))
                    ) : (
                      <option value="" disabled>No subjects in database</option>
                    )}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Topic
                  </span>
                  <select
                    value={questionForm.topic}
                    onChange={(e) => setQuestionForm({ ...questionForm, topic: e.target.value })}
                    disabled={!questionForm.subject}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg py-2.5 px-3 text-white text-xs focus:outline-none focus:border-violet-400 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="">
                      {questionForm.subject ? "Select topic (optional)…" : "Select a subject first"}
                    </option>
                    {(() => {
                      const subjectObj = dbSubjects?.find(s => s.name === questionForm.subject);
                      if (!subjectObj || !dbTopics) return null;
                      const filteredTopics = dbTopics.filter(
                        t => t.subject_id === (subjectObj.uuid || subjectObj.id)
                      );
                      return Array.from(new Set(filteredTopics.map(t => t.name))).map(topicName => (
                        <option key={topicName} value={topicName as string}>{topicName as string}</option>
                      ));
                    })()}
                  </select>
                </label>
              </div>

              {/* Question Stem */}
              <label className="block space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-300">
                  Question Stem <span className="text-rose-400">*</span>
                </span>
                <textarea
                  value={questionForm.questionText}
                  onChange={(e) => setQuestionForm({ ...questionForm, questionText: e.target.value })}
                  placeholder="Write the clinical scenario or MCQ stem clearly…"
                  rows={3}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg py-2.5 px-3 text-white text-xs leading-relaxed placeholder:text-slate-500 focus:outline-none focus:border-violet-400 resize-y min-h-[84px] transition-colors"
                  required
                />
              </label>

              {/* Answer Options with Integrated Correct Answer Selector */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-300">
                    Answer Options <span className="text-rose-400">*</span>
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Click a letter badge to mark the correct answer
                  </span>
                </div>

                <div className="space-y-2">
                  {questionForm.options.map((opt, optIdx) => {
                    const letter = String.fromCharCode(65 + optIdx);
                    const isCorrect = questionForm.correctOptionIndex === optIdx;
                    return (
                      <div
                        key={optIdx}
                        className={`flex items-center gap-2.5 p-2 rounded-lg border transition-colors ${
                          isCorrect
                            ? "border-emerald-500/50 bg-emerald-500/10"
                            : "border-slate-800 bg-slate-950/70 focus-within:border-violet-500/60"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setQuestionForm({ ...questionForm, correctOptionIndex: optIdx })}
                          aria-pressed={isCorrect}
                          aria-label={`Mark Option ${letter} as correct answer`}
                          title={`Mark Option ${letter} as correct`}
                          className={`size-8 rounded-md border text-xs font-bold flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                            isCorrect
                              ? "bg-emerald-600 border-emerald-500 text-white"
                              : "bg-slate-900 border-slate-700 text-slate-300 hover:border-emerald-500/60 hover:text-emerald-300"
                          }`}
                        >
                          {isCorrect ? <Check className="w-3.5 h-3.5" /> : letter}
                        </button>

                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const updatedOpts = [...questionForm.options];
                            updatedOpts[optIdx] = e.target.value;
                            setQuestionForm({ ...questionForm, options: updatedOpts });
                          }}
                          placeholder={`Option ${letter} text…`}
                          className="flex-1 min-w-0 bg-transparent border-0 py-1.5 px-1 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                          required
                        />

                        {isCorrect && (
                          <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded shrink-0">
                            Correct ({letter})
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Full-width Explanation Rich Text Editor */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold text-slate-300">
                  Reference Explanation
                </span>
                <RichTextEditor
                  value={questionForm.explanation || ""}
                  onChange={(val) => setQuestionForm({ ...questionForm, explanation: val })}
                  placeholder="Enter detailed clinical rationale, references, or key takeaways…"
                />
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-slate-800 bg-slate-900 shrink-0">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>
                  Correct answer:{" "}
                  <strong className="text-emerald-300">
                    Option {String.fromCharCode(65 + questionForm.correctOptionIndex)}
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSavingQuestion}
                  onClick={() => {
                    setIsEditingQuestion(null);
                    setIsCreatingQuestion(false);
                    setQuestionModalError("");
                  }}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingQuestion}
                  className="admin-button-success text-xs font-bold px-4 py-2 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-2 disabled:opacity-50"
                >
                  {isSavingQuestion ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving…</span>
                    </>
                  ) : (
                    <span>{isEditingQuestion ? "Save Changes" : "Add to Pool & Set"}</span>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </fieldset>
  );
};
