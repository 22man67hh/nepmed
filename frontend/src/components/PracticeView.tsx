/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from "react";
import { 
  Dumbbell, 
  Clock, 
  Sliders, 
  Play, 
  Check, 
  HelpCircle, 
  ChevronRight, 
  Sparkles,
  BookOpen,
  ArrowRight,
  Info,
  Search,
  PlusCircle,
  FileSpreadsheet,
  CheckCircle2,
  FolderOpen,
  Upload,
  Share
} from "lucide-react";
import { QuestionSet, Question, CMSContent, Exam } from "../types";
import { 
  SUBJECTS_CLASSIFICATION, 
  normalizeSubjectName, 
  MEC_UG_CLASSIFICATION,
  UGSubjectCategory,
  UGTopic,
  ALL_STANDARD_SUBJECTS,
  MEC_UG_SUBJECT_WEIGHTS,
  MEC_UG_TOPIC_WEIGHTS,
  MEC_PG_SUBJECT_WEIGHTS,
  SubjectItem
} from "../subjectsData";
import RichTextEditor from "./RichTextEditor";

interface PracticeSubject {
  uuid?: string;
  id?: string | number;
  name: string;
  exam_id?: string | number | null;
  exam_slug?: string | null;
  exam?: Exam | null;
  exams?: (Exam & { pivot: { weight: number | string | null } })[];
  icon?: string | null;
  weight?: number | string | null;
  category?: string | null;
}

interface PracticeTopic {
  subject_id: string | number;
  name: string;
  icon?: string | null;
  weight?: number | string | null;
}

const nameKey = (name: string) => name.trim().toLowerCase();
const subjectAlias = (name: string) => nameKey(normalizeSubjectName(name.trim()));
const examValue = (exam: Exam) => String(exam.slug || exam.code || exam.id);
const examIdentifiers = (exam: Exam) => [exam.id, exam.slug, exam.code];

function matchesExam(identifiers: (string | number | null | undefined)[], keys: Set<string>) {
  return identifiers.some(key => key != null && keys.has(nameKey(String(key))));
}

function examAssignments(subject: PracticeSubject) {
  return (subject.exams?.length
    ? subject.exams.flatMap(examIdentifiers)
    : [subject.exam_id, subject.exam_slug, subject.exam?.id, subject.exam?.slug, subject.exam?.code]
  ).filter(key => key != null && key !== "");
}

function syllabusWeight(subject: PracticeSubject, keys: Set<string>) {
  const assignment = subject.exams?.find(exam => matchesExam(examIdentifiers(exam), keys));
  return assignment ? Number(assignment.pivot.weight ?? 0) : subject.weight == null ? undefined : Number(subject.weight);
}

interface PracticeViewProps {
  allSets: QuestionSet[];
  targetExam: string;
  independentQuestions: Question[];
  onStartCustomSession: (customSet: QuestionSet, mode: "timed" | "tutor") => void;
  userDraftQuestions: Question[];
  setUserDraftQuestions: React.Dispatch<React.SetStateAction<Question[]>>;
  onSaveSets?: (sets: QuestionSet[]) => void;
  cmsContent: CMSContent;
  dbExams: Exam[];
  dbSubjects: PracticeSubject[];
  dbTopics: PracticeTopic[];
}

export default function PracticeView({ 
  allSets, 
  targetExam, 
  independentQuestions, 
  onStartCustomSession,
  userDraftQuestions,
  setUserDraftQuestions,
  onSaveSets,
  cmsContent,
  dbExams,
  dbSubjects,
  dbTopics
}: PracticeViewProps) {
  const [syllabusExam, setSyllabusExam] = useState<string>();
  const practiceExam = syllabusExam ?? targetExam;
  const selectedExam = dbExams.find(exam =>
    examIdentifiers(exam).some(key => key != null && nameKey(String(key)) === nameKey(practiceExam))
  );
  const selectedSyllabus = selectedExam ? examValue(selectedExam) : practiceExam;
  const examKey = nameKey(selectedSyllabus);
  const examKeys = useMemo(() => new Set(
    [practiceExam, selectedExam?.id, selectedExam?.slug, selectedExam?.code]
      .filter(key => key != null && key !== "")
      .map(key => nameKey(String(key)))
  ), [practiceExam, selectedExam]);
  const syllabusOptions = dbExams.length
    ? dbExams.filter(exam => exam.status !== "inactive" || exam.id === selectedExam?.id)
        .map(exam => ({ value: examValue(exam), label: exam.name }))
    : (cmsContent.targetExams ?? []).map(exam => ({ value: exam.id, label: exam.name }));
  const configuredExam = cmsContent.targetExams?.find(exam => examKeys.has(nameKey(String(exam.id))));
  const currentExamStyle: "mec-ug" | "mec-pg" = configuredExam?.style
    || (examKey.includes("ug") || examKey.includes("undergrad") ? "mec-ug" : "mec-pg");

  const examSubjects = useMemo(() => {
    const syllabus = currentExamStyle === "mec-ug"
      ? cmsContent.mecUgClassification || MEC_UG_CLASSIFICATION
      : cmsContent.mecPgClassification || ALL_STANDARD_SUBJECTS.map(subject => ({ subject, enabled: true, targetExam: "mec-pg" }));
    const syllabusNames = new Set(syllabus
      .filter(item => item.enabled !== false && (item.targetExam
        ? item.targetExam === "all" || examKeys.has(nameKey(item.targetExam))
        : examKey === currentExamStyle))
      .map(item => nameKey(item.subject)));

    return dbSubjects.filter(subject => {
      const assignments = examAssignments(subject);
      if (assignments.length > 0) {
        return matchesExam(assignments, examKeys);
      }
      return syllabusNames.has(nameKey(subject.name));
    });
  }, [currentExamStyle, cmsContent.mecUgClassification, cmsContent.mecPgClassification, examKey, examKeys, dbSubjects]);

  const sharedSubjects = useMemo(() => {
    if (examSubjects.length > 0) return [];

    const populatedIds = new Set<string>();
    const populatedNames = new Set<string>();
    for (const question of independentQuestions) {
      if (question.subjectId != null) populatedIds.add(question.subjectId);
      else if (question.subject?.trim()) populatedNames.add(nameKey(question.subject));
    }
    const hasQuestions = (subject: PracticeSubject) => {
      const id = subject.uuid ?? subject.id;
      return (id != null && populatedIds.has(String(id))) || populatedNames.has(nameKey(subject.name));
    };
    return dbSubjects.filter(subject => examAssignments(subject).length === 0 && hasQuestions(subject));
  }, [dbSubjects, examSubjects, independentQuestions]);
  const isSharedPractice = sharedSubjects.length > 0;
  const matchingSubjects = isSharedPractice ? sharedSubjects : examSubjects;

  const MEC_UG_CLASSIFICATION_DYNAMIC = useMemo(() => {
    return matchingSubjects.map(sub => {
      const subjectId = sub.uuid ?? sub.id;
      const matchedTopics = subjectId == null ? [] : dbTopics.filter(t => String(t.subject_id) === String(subjectId));
      return {
        subject: sub.name,
        icon: sub.icon || "book-open",
        weight: syllabusWeight(sub, examKeys) ?? 0,
        topics: matchedTopics.map(t => ({
          name: t.name,
          icon: t.icon || "tag",
          weight: Number(t.weight) || 0
        }))
      };
    });
  }, [matchingSubjects, dbTopics, examKeys]);

  const SUBJECTS_CLASSIFICATION_DYNAMIC = useMemo(() => {
    // Auto-discover unique categories from the DB subjects instead of hardcoding preclinical/clinical/short
    const grouped: Record<string, SubjectItem[]> = {};
    
    matchingSubjects.forEach(sub => {
      // Default to "General" if no category is provided by DB
      const category = sub.category ? String(sub.category).toLowerCase() : "general";
      if (!grouped[category]) {
        grouped[category] = [];
      }
      grouped[category].push({ name: sub.name, icon: sub.icon || "book-open" });
    });
    
    return grouped;
  }, [matchingSubjects]);

  // Dynamically calculate UG subject weights
  const MEC_UG_SUBJECT_WEIGHTS_DYNAMIC = useMemo(() => {
    const weights: Record<string, number> = {};
    MEC_UG_CLASSIFICATION_DYNAMIC.forEach(cat => {
      weights[cat.subject] = cat.weight;
    });
    return weights;
  }, [MEC_UG_CLASSIFICATION_DYNAMIC]);

  const MEC_PG_SUBJECT_WEIGHTS_DYNAMIC = useMemo(() => {
    const configuredWeights: Record<string, number> = { ...MEC_PG_SUBJECT_WEIGHTS };
    const classification = cmsContent.mecPgClassification ?? [];
    const examItems = classification.filter(item => item.targetExam && examKeys.has(nameKey(item.targetExam)));
    const items = examItems.length > 0 ? examItems : classification.filter(item =>
      !item.targetExam || item.targetExam === "all" || item.targetExam === "mec-pg"
    );

    for (const item of items) {
      if (item.enabled !== false) configuredWeights[item.subject] = item.weight;
    }

    return Object.fromEntries(matchingSubjects.map(subject => [
      subject.name,
      syllabusWeight(subject, examKeys) ?? configuredWeights[subject.name] ?? 0
    ]));
  }, [cmsContent.mecPgClassification, matchingSubjects, examKeys]);

  // Toggle between Practice Engine, Student Creator Hub, and Question Search
  const [activeTab, setActiveTab] = useState<"practice" | "creator" | "search">("practice");
  
  // Reset the practice selection when the syllabus changes.
  React.useEffect(() => {
    setCustomCount(10);
    
    // Set dynamic default subjects based on loaded DB data instead of hardcoded fallbacks
    let defaultUg = "Physics";
    let defaultPg = "General";
    
    if (MEC_UG_CLASSIFICATION_DYNAMIC.length > 0) {
      defaultUg = MEC_UG_CLASSIFICATION_DYNAMIC[0].subject;
    }
    
    const pgKeys = Object.keys(SUBJECTS_CLASSIFICATION_DYNAMIC);
    if (pgKeys.length > 0 && SUBJECTS_CLASSIFICATION_DYNAMIC[pgKeys[0]].length > 0) {
      defaultPg = SUBJECTS_CLASSIFICATION_DYNAMIC[pgKeys[0]][0].name;
    }
    
    if (currentExamStyle === "mec-ug") {
      setDraftSubject(defaultUg);
      setUgSubjectTab(defaultUg);
      setSelectedSubject(MEC_UG_CLASSIFICATION_DYNAMIC[0]?.subject ?? null);
    } else {
      setDraftSubject(defaultPg);
      setSelectedSubject(null);
      
      const keys = Object.keys(SUBJECTS_CLASSIFICATION_DYNAMIC);
      if (keys.length > 0 && !keys.includes(preclinicalTab)) {
        setPreclinicalTab(keys[0]);
      }
    }
    setSelectedTopic(null);
  }, [selectedSyllabus, currentExamStyle, MEC_UG_CLASSIFICATION_DYNAMIC, SUBJECTS_CLASSIFICATION_DYNAMIC]);

  // standard medical tabs (for non-ug style)
  const [preclinicalTab, setPreclinicalTab] = useState<string>("general");
  
  // active subject tab in MEC-UG mode
  const [ugSubjectTab, setUgSubjectTab] = useState<string>("Physics");
  
  // Selected category/topic states
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);

  // Custom configuration states
  const [customCount, setCustomCount] = useState<number>(10);
  const [customMode, setCustomMode] = useState<"timed" | "tutor">("timed");

  // Question Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResult, setSearchResult] = useState<Question | null>(null);
  const [searchFeedback, setSearchFeedback] = useState("");

  // Student Draft Form States
  const [draftText, setDraftText] = useState("");
  const [draftOptions, setDraftOptions] = useState(["", "", "", ""]);
  const [draftCorrectIdx, setDraftCorrectIdx] = useState(0);
  const [draftExplanation, setDraftExplanation] = useState("");
  const [draftSubject, setDraftSubject] = useState("");
  const [draftTopic, setDraftTopic] = useState("General");
  const [formSuccessMessage, setFormSuccessMessage] = useState("");

  // Creator Hub Sub-tabs / Modes
  const [creatorMode, setCreatorMode] = useState<"interactive" | "bulk" | "custom-set">("interactive");
  const [bulkFileError, setBulkFileError] = useState("");
  const [bulkParsedQuestions, setBulkParsedQuestions] = useState<Question[]>([]);
  const [bulkSubject, setBulkSubject] = useState("");
  const [bulkTopic, setBulkTopic] = useState("General");

  // Custom Set builder state variables
  const [customSetName, setCustomSetName] = useState("My Custom Exam Set");
  const [customSetDuration, setCustomSetDuration] = useState("60");
  const [customSetExamType, setCustomSetExamType] = useState(selectedSyllabus);
  const [customSetQuestions, setCustomSetQuestions] = useState<Question[]>([]);
  const [customSetPasteText, setCustomSetPasteText] = useState("");
  const [customSetShowPaste, setCustomSetShowPaste] = useState(false);
  const [customSetManualText, setCustomSetManualText] = useState("");
  const [customSetManualOptions, setCustomSetManualOptions] = useState(["", "", "", ""]);
  const [customSetManualCorrect, setCustomSetManualCorrect] = useState(0);
  const [customSetManualExplanation, setCustomSetManualExplanation] = useState("");
  const [customSetManualSubject, setCustomSetManualSubject] = useState("");
  const [customSetManualTopic, setCustomSetManualTopic] = useState("General");

  // Reset bulk and draft subjects when targetExam changes
  React.useEffect(() => {
    let defaultUg = "Physics";
    let defaultPg = "General";
    
    if (MEC_UG_CLASSIFICATION_DYNAMIC.length > 0) {
      defaultUg = MEC_UG_CLASSIFICATION_DYNAMIC[0].subject;
    }
    
    const pgKeys = Object.keys(SUBJECTS_CLASSIFICATION_DYNAMIC);
    if (pgKeys.length > 0 && SUBJECTS_CLASSIFICATION_DYNAMIC[pgKeys[0]].length > 0) {
      defaultPg = SUBJECTS_CLASSIFICATION_DYNAMIC[pgKeys[0]][0].name;
    }
    
    const isUg = currentExamStyle === "mec-ug";
    const defaultSub = isUg ? defaultUg : defaultPg;
    
    setDraftSubject(defaultSub);
    setBulkSubject(defaultSub);
    setCustomSetManualSubject(defaultSub);
    setCustomSetExamType(selectedSyllabus);
  }, [selectedSyllabus, currentExamStyle, MEC_UG_CLASSIFICATION_DYNAMIC, SUBJECTS_CLASSIFICATION_DYNAMIC]);

  // Dynamically calculate subjects for Creator Hub based on active target exam format
  const creatorSubjects = useMemo(() => {
    if (currentExamStyle === "mec-ug") {
      return MEC_UG_CLASSIFICATION_DYNAMIC.map(cat => cat.subject);
    } else {
      const allSubjects: string[] = [];
      Object.values(SUBJECTS_CLASSIFICATION_DYNAMIC).forEach(subjectList => {
        subjectList.forEach(s => allSubjects.push(s.name));
      });
      return allSubjects;
    }
  }, [currentExamStyle, MEC_UG_CLASSIFICATION_DYNAMIC, SUBJECTS_CLASSIFICATION_DYNAMIC]);

  // Dynamically calculate topics based on draftSubject
  const dynamicTopics = useMemo(() => {
    const ugSub = MEC_UG_CLASSIFICATION_DYNAMIC.find(cat => cat.subject === draftSubject);
    if (ugSub) {
      return ugSub.topics.map(t => t.name);
    }
    return ["General Core", "Clinical Case Study", "Syllabus Overview", "Pathophysiology", "Diagnostic Integration"];
  }, [draftSubject, MEC_UG_CLASSIFICATION_DYNAMIC]);

  // Dynamically calculate topics based on bulkSubject
  const dynamicBulkTopics = useMemo(() => {
    const ugSub = MEC_UG_CLASSIFICATION_DYNAMIC.find(cat => cat.subject === bulkSubject);
    if (ugSub) {
      return ugSub.topics.map(t => t.name);
    }
    return ["General Core", "Clinical Case Study", "Syllabus Overview", "Pathophysiology", "Diagnostic Integration"];
  }, [bulkSubject, MEC_UG_CLASSIFICATION_DYNAMIC]);

  // Keep topic selection synchronized with active subject
  React.useEffect(() => {
    if (dynamicTopics.length > 0 && !dynamicTopics.includes(draftTopic)) {
      setDraftTopic(dynamicTopics[0]);
    }
  }, [draftSubject, dynamicTopics]);

  React.useEffect(() => {
    if (dynamicBulkTopics.length > 0 && !dynamicBulkTopics.includes(bulkTopic)) {
      setBulkTopic(dynamicBulkTopics[0]);
    }
  }, [bulkSubject, dynamicBulkTopics]);

  // Robust Client-side CSV Parser Helper
  const parseCSV = (text: string): string[][] => {
    const lines = text.split(/\r?\n/);
    const result: string[][] = [];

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

      // Skip header row if it contains keywords
      if (i === 0 && row.some(col => {
        const lower = col.toLowerCase();
        return lower.includes("question") || lower.includes("explanation") || lower.includes("option") || lower.includes("correct");
      })) {
        continue;
      }

      result.push(row);
    }
    return result;
  };

  const handleBulkCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkFileError("");
    setBulkParsedQuestions([]);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const text = evt.target?.result as string;
        if (!text) {
          setBulkFileError("Uploaded file is empty.");
          return;
        }

        const rows = parseCSV(text);
        if (rows.length === 0) {
          setBulkFileError("No data rows found in the CSV file.");
          return;
        }

        const questions: Question[] = rows.map((row, index) => {
          const questionText = row[0] || `MCQ Item ${index + 1}`;
          const optA = row[1] || "";
          const optB = row[2] || "";
          const optC = row[3] || "";
          const optD = row[4] || "";
          
          const correctStr = (row[5] || "A").trim().toLowerCase();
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

          const explanation = row[6] || "No explanation provided.";

          return {
            id: `BULK-DRAFT-${Date.now().toString().slice(-4)}-${index}`,
            questionText,
            options: [optA, optB, optC, optD],
            correctOptionIndex,
            explanation,
            subject: bulkSubject,
            topic: currentExamStyle === "mec-ug" ? bulkTopic : "General Core",
            referenceYear: new Date().getFullYear().toString()
          };
        });

        setBulkParsedQuestions(questions);
      } catch (err) {
        setBulkFileError("Failed to parse file. Make sure it's a valid CSV file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const parseCustomSetExcelText = (text: string) => {
    if (!text.trim()) return;
    const lines = text.split(/\r?\n/);
    const added: Question[] = [];
    lines.forEach((line, index) => {
      if (!line.trim()) return;
      const cols = line.split("\t");
      if (cols.length < 5) return;
      
      const qText = cols[0] || "";
      const opts = [cols[1] || "", cols[2] || "", cols[3] || "", cols[4] || ""];
      let correctIdx = 0;
      if (cols[5]) {
        const key = cols[5].trim().toUpperCase();
        if (key === "A" || key === "0") correctIdx = 0;
        else if (key === "B" || key === "1") correctIdx = 1;
        else if (key === "C" || key === "2") correctIdx = 2;
        else if (key === "D" || key === "3") correctIdx = 3;
      }
      const expl = cols[6] || "No explanation provided.";
      const sub = cols[7] || "General";
      const top = cols[8] || "General";

      added.push({
        id: `q-custom-${Date.now()}-${index}`,
        questionText: qText,
        options: opts,
        correctOptionIndex: correctIdx,
        explanation: expl,
        subject: sub,
        topic: top
      });
    });

    if (added.length > 0) {
      setCustomSetQuestions([...customSetQuestions, ...added]);
      setFormSuccessMessage(`🎉 Successfully parsed and added ${added.length} questions from Excel paste!`);
      setTimeout(() => setFormSuccessMessage(""), 5000);
    }
  };

  const handleCustomSetCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      if (!text) return;
      
      const lines = text.split(/\r?\n/);
      const added: Question[] = [];
      lines.forEach((line, index) => {
        if (!line.trim()) return;
        const cols = line.split(",").map(c => c.replace(/^"|"$/g, "").trim());
        if (cols.length < 5) return;

        const qText = cols[0] || "";
        const opts = [cols[1] || "", cols[2] || "", cols[3] || "", cols[4] || ""];
        let correctIdx = 0;
        if (cols[5]) {
          const key = cols[5].toUpperCase();
          if (key === "A" || key === "0") correctIdx = 0;
          else if (key === "B" || key === "1") correctIdx = 1;
          else if (key === "C" || key === "2") correctIdx = 2;
          else if (key === "D" || key === "3") correctIdx = 3;
        }
        const expl = cols[6] || "No explanation provided.";
        const sub = cols[7] || "General";
        const top = cols[8] || "General";

        added.push({
          id: `q-custom-${Date.now()}-${index}`,
          questionText: qText,
          options: opts,
          correctOptionIndex: correctIdx,
          explanation: expl,
          subject: sub,
          topic: top
        });
      });

      if (added.length > 0) {
        setCustomSetQuestions([...customSetQuestions, ...added]);
        setFormSuccessMessage(`🎉 Successfully parsed and added ${added.length} questions from CSV file!`);
        setTimeout(() => setFormSuccessMessage(""), 5000);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleAddManualCustomQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customSetManualText.trim()) return;
    if (customSetManualOptions.some(o => !o.trim())) {
      alert("Please fill all 4 options!");
      return;
    }

    const newQ: Question = {
      id: `q-custom-${Date.now()}`,
      questionText: customSetManualText.trim(),
      options: [...customSetManualOptions],
      correctOptionIndex: customSetManualCorrect,
      explanation: customSetManualExplanation.trim() || "No explanation provided.",
      subject: customSetManualSubject,
      topic: customSetManualTopic
    };

    setCustomSetQuestions([...customSetQuestions, newQ]);
    setCustomSetManualText("");
    setCustomSetManualOptions(["", "", "", ""]);
    setCustomSetManualCorrect(0);
    setCustomSetManualExplanation("");

    setFormSuccessMessage("✍️ Added 1 question to your custom set draft list!");
    setTimeout(() => setFormSuccessMessage(""), 4000);
  };

  const handleSaveCustomSet = () => {
    if (customSetQuestions.length === 0) {
      alert("Please add at least 1 question to your custom set!");
      return;
    }

    const finalSet: QuestionSet = {
      id: `set-custom-${Date.now()}`,
      title: customSetName.trim() || "My Custom Set",
      examType: customSetExamType as any,
      type: "mock-test",
      questions: customSetQuestions,
      isFree: true,
      price: 0,
      durationMinutes: Number(customSetDuration) || 60,
      correctMarks: 1,
      incorrectMarks: 0.25
    };

    if (onSaveSets) {
      onSaveSets([...allSets, finalSet]);
    }

    setCustomSetName("My Custom Exam Set");
    setCustomSetDuration("60");
    setCustomSetQuestions([]);
    
    setFormSuccessMessage(`🚀 Successfully created and saved custom set: "${finalSet.title}"! You can now choose it from the Mock Tests list.`);
    setTimeout(() => setFormSuccessMessage(""), 10000);
  };

  const handleFullSetJSONUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const parsed = JSON.parse(evt.target?.result as string);
        if (!parsed.title || !Array.isArray(parsed.questions)) {
          alert("Invalid file format. Make sure it contains 'title' and a 'questions' array.");
          return;
        }
        
        setCustomSetName(parsed.title);
        setCustomSetDuration(parsed.durationMinutes ? String(parsed.durationMinutes) : "60");
        setCustomSetExamType(parsed.examType || "mec-ug");
        
        const processedQs = parsed.questions.map((q: any, index: number) => ({
          id: q.id || `q-custom-${Date.now()}-${index}`,
          questionText: q.questionText || "",
          options: Array.isArray(q.options) ? q.options : ["", "", "", ""],
          correctOptionIndex: typeof q.correctOptionIndex === "number" ? q.correctOptionIndex : 0,
          explanation: q.explanation || "No explanation provided.",
          subject: q.subject || "General",
          topic: q.topic || "General"
        }));
        
        setCustomSetQuestions(processedQs);
        setFormSuccessMessage(`🎉 Successfully loaded complete set "${parsed.title}" with ${processedQs.length} questions! Click "Create & Save Custom Set" below to finalize.`);
        setTimeout(() => setFormSuccessMessage(""), 10000);
      } catch (err) {
        alert("Error parsing JSON file. Please ensure it's a valid JSON custom set file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleExportDraftSet = () => {
    if (customSetQuestions.length === 0) {
      alert("Add some questions or details to your custom set before exporting!");
      return;
    }
    const draftSet = {
      title: customSetName.trim() || "My Custom Set",
      examType: customSetExamType,
      durationMinutes: Number(customSetDuration) || 60,
      questions: customSetQuestions
    };
    
    const jsonStr = JSON.stringify(draftSet, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${draftSet.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_custom_set.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const submitBulkToReview = () => {
    if (bulkParsedQuestions.length === 0) return;
    
    const finalQuestions = bulkParsedQuestions.map(q => ({
      ...q,
      subject: bulkSubject,
      topic: currentExamStyle === "mec-ug" ? bulkTopic : "General Core"
    }));

    setUserDraftQuestions(prev => [...finalQuestions, ...prev]);
    setFormSuccessMessage(`Successfully uploaded and submitted ${finalQuestions.length} MCQs for Editorial Review!`);
    setBulkParsedQuestions([]);
    setTimeout(() => setFormSuccessMessage(""), 8000);
  };

  const practiceBulkQuestions = () => {
    if (bulkParsedQuestions.length === 0) return;

    const finalQuestions = bulkParsedQuestions.map(q => ({
      ...q,
      subject: bulkSubject,
      topic: currentExamStyle === "mec-ug" ? bulkTopic : "General Core"
    }));

    const workoutSet: QuestionSet = {
      id: `bulk-practice-${Date.now()}`,
      title: `Bulk: ${bulkSubject}${currentExamStyle === "mec-ug" ? ` - ${bulkTopic}` : ""}`,
      examType: selectedSyllabus,
      type: "mock-test",
      durationMinutes: Math.max(1, Math.round(finalQuestions.length * 1.5)),
      questions: finalQuestions,
      correctMarks: 1,
      incorrectMarks: 0.25,
      isFree: true,
      price: 0
    };

    onStartCustomSession(workoutSet, "tutor");
  };

  // 1. Gather all questions (from official sets AND independent questions pool)
  const allPoolQuestions = useMemo(() => {
    const questions: Question[] = [];
    
    // Add official set questions
    allSets.forEach(set => {
      set.questions.forEach(q => {
        questions.push({
          ...q,
          // Attach default stats if missing
          correctPercentage: q.correctPercentage || undefined
        });
      });
    });

    // Add independent questions
    independentQuestions.forEach(q => {
      questions.push({
        ...q
      });
    });

    return questions;
  }, [allSets, independentQuestions]);

  // Index the selected exam's questions by subject and by topic within that subject.
  const classifiedPool = useMemo(() => {
    const subjectIds = new Map<string, string>();
    const subjectNames = new Map<string, string>();
    const aliases = new Map<string, string>();
    for (const subject of matchingSubjects) {
      const id = subject.uuid ?? subject.id;
      if (id != null) subjectIds.set(String(id), subject.name);
      subjectNames.set(nameKey(subject.name), subject.name);
      aliases.set(subjectAlias(subject.name), subject.name);
    }

    const subjectMap = new Map<string, Question[]>();
    const topicMap = new Map<string, Map<string, Question[]>>();
    const examQuestions = [
      ...independentQuestions,
      ...allSets.filter(set => matchesExam([set.exam_id, set.examType], examKeys)).flatMap(set => set.questions)
    ];
    const indexed = new Set<string>();
    for (const question of examQuestions) {
      if (indexed.has(question.id)) continue;
      const subject = question.subjectId != null
        ? subjectIds.get(question.subjectId)
        : question.subject && (subjectNames.get(nameKey(question.subject)) ?? aliases.get(subjectAlias(question.subject)));
      if (!subject) continue;
      indexed.add(question.id);

      if (!subjectMap.has(subject)) subjectMap.set(subject, []);
      subjectMap.get(subject)!.push(question);

      if (question.topic?.trim()) {
        const topic = nameKey(question.topic);
        if (!topicMap.has(subject)) topicMap.set(subject, new Map());
        const subjectTopics = topicMap.get(subject)!;
        if (!subjectTopics.has(topic)) subjectTopics.set(topic, []);
        subjectTopics.get(topic)!.push(question);
      }
    }

    return { subjectMap, topicMap };
  }, [allSets, independentQuestions, matchingSubjects, examKeys]);

  // Handle Search question by unique ID
  const handleSearchQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchResult(null);
    setSearchFeedback("");

    const cleanQuery = searchQuery.trim().toUpperCase();
    if (!cleanQuery) return;

    const found = allPoolQuestions.find(q => q.id.toUpperCase() === cleanQuery);
    if (found) {
      setSearchResult(found);
    } else {
      setSearchFeedback(`No question found with ID "${cleanQuery}". Try search terms like MECUG-2501 or MECPG-1001.`);
    }
  };

  // Launch a single question search-practice session
  const startSingleQuestionPractice = (q: Question) => {
    const singleSet: QuestionSet = {
      id: `search-practice-${Date.now()}`,
      title: `Quick Review: ${q.id}`,
      examType: selectedSyllabus,
      type: "mock-test",
      durationMinutes: 2,
      questions: [q],
      correctMarks: 1,
      incorrectMarks: 0.25,
      isFree: true,
      price: 0
    };
    onStartCustomSession(singleSet, "tutor");
  };

  // Handle click on subject/topic
  const handleSelectSubject = (subjectName: string) => {
    const available = classifiedPool.subjectMap.get(subjectName)?.length || 0;
    setSelectedSubject(subjectName);
    setSelectedTopic(null);
    setCustomCount(Math.min(10, available > 0 ? available : 1));
  };

  const handleSelectTopic = (subjectName: string, topicName: string) => {
    const available = classifiedPool.topicMap.get(subjectName)?.get(nameKey(topicName))?.length || 0;
    setSelectedSubject(subjectName);
    setSelectedTopic(topicName);
    setCustomCount(Math.min(10, available > 0 ? available : 1));
  };

  // Launch Customized Session
  const handleStartWorkout = () => {
    if (selectedPool.length === 0) return;

    const title = selectedTopic
      ? `${selectedSubject} - ${selectedTopic} Topic Practice`
      : `${selectedSubject} Subject Practice`;

    // Shuffle and slice
    const shuffled = [...selectedPool].sort(() => 0.5 - Math.random());
    const selectedQuestions = shuffled.slice(0, selectedCount);

    // Calculate duration (1.5 mins per question)
    const calculatedDuration = Math.max(1, Math.round(selectedQuestions.length * 1.5));

    const workoutSet: QuestionSet = {
      id: `practice-workout-${Date.now()}`,
      title,
      examType: selectedSyllabus,
      type: "mock-test",
      durationMinutes: calculatedDuration,
      questions: selectedQuestions,
      correctMarks: 1,
      incorrectMarks: 0.25,
      isFree: true,
      price: 0
    };

    onStartCustomSession(workoutSet, customMode);
  };

  // Handle draft question submission
  const handleAddUserDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftText.trim()) {
      alert("Please provide the question body text!");
      return;
    }
    if (draftOptions.some(opt => !opt.trim())) {
      alert("Please fill out all 4 option textboxes!");
      return;
    }

    const newDraft: Question = {
      id: `USER-DRAFT-${Date.now().toString().slice(-4)}`,
      questionText: draftText,
      options: [...draftOptions],
      correctOptionIndex: draftCorrectIdx,
      explanation: draftExplanation || "No custom explanation provided.",
      subject: draftSubject,
      topic: currentExamStyle === "mec-ug" ? draftTopic : "General Core",
      referenceYear: new Date().getFullYear().toString()
    };

    setUserDraftQuestions(prev => [newDraft, ...prev]);

    // Reset Form
    setDraftText("");
    setDraftOptions(["", "", "", ""]);
    setDraftCorrectIdx(0);
    setDraftExplanation("");
    setFormSuccessMessage("Your MCQ question was sent successfully to the Editorial Review Board! Admin panels can now review, format, approve, and upload it.");
    
    setTimeout(() => {
      setFormSuccessMessage("");
    }, 8000);
  };

  const selectedPool = selectedSubject
    ? (selectedTopic
        ? classifiedPool.topicMap.get(selectedSubject)?.get(nameKey(selectedTopic))
        : classifiedPool.subjectMap.get(selectedSubject)) ?? []
    : [];
  const selectedPoolSize = selectedPool.length;
  const selectedCount = Math.min(customCount, selectedPoolSize);

  return (
    <div className="portal-page space-y-6" id="subject-wise-practice-container">
      {/* Premium Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-portal-surface border border-portal-border p-6 rounded-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-80 h-80 bg-portal-brand/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-portal-brand/10 border border-portal-brand/20 text-portal-brand text-[10px] font-bold uppercase tracking-wider">
            <Sparkles className="w-3 h-3 text-portal-brand" /> Dynamic Question engine
          </div>
          <h1 className="text-2xl font-black text-portal-text tracking-tight">Subject Wise Practice</h1>
          <p className="text-xs text-portal-muted max-w-lg leading-relaxed">
            Practice specific chapters and branches. Filter by classification, search by serial ID, or write and submit your own customized clinical boards items!
          </p>
        </div>

        {/* Total stats counters */}
        <div className="relative z-10 flex items-center gap-3 bg-portal-inset p-4 rounded-xl border border-portal-border shrink-0">
          <div className="bg-portal-brand/10 p-2.5 rounded-lg border border-portal-brand/20">
            <FolderOpen className="w-5 h-5 text-portal-brand" />
          </div>
          <div>
            <span className="block text-[9px] font-bold text-portal-muted uppercase tracking-wider">Indexed Pool</span>
            <span className="text-base font-black text-portal-text font-mono block">
              {allPoolQuestions.length} MCQ Items
            </span>
          </div>
        </div>
      </div>

      {/* Primary Tab Navigation */}
      <div className="flex border-b border-portal-border gap-1 select-none">
        <button
          onClick={() => setActiveTab("practice")}
          className={`px-4 py-2 text-xs font-bold transition-all border-b-2 cursor-pointer ${
            activeTab === "practice"
              ? "border-portal-brand text-portal-text"
              : "border-transparent text-portal-muted hover:text-portal-secondary"
          }`}
        >
          🏋️ Practice Subjects
        </button>
        {/* <button
          onClick={() => setActiveTab("creator")}
          className={`px-4 py-2 text-xs font-bold transition-all border-b-2 cursor-pointer ${
            activeTab === "creator"
              ? "border-portal-brand text-portal-text"
              : "border-transparent text-portal-muted hover:text-portal-secondary"
          }`}
        >
          ✍️ Student Creator Hub
        </button> */}
        {/* <button
          onClick={() => setActiveTab("search")}
          className={`px-4 py-2 text-xs font-bold transition-all border-b-2 cursor-pointer ${
            activeTab === "search"
              ? "border-portal-brand text-portal-text"
              : "border-transparent text-portal-muted hover:text-portal-secondary"
          }`}
        >
          🔍 Search Question by ID
        </button> */}
      </div>

      {activeTab === "practice" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Main List */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-portal-border bg-portal-inset px-3 py-2">
              <label htmlFor="practice-syllabus" className="text-[10px] font-bold uppercase tracking-wider text-portal-muted">
                Select Practice Syllabus
              </label>
              <select
                id="practice-syllabus"
                value={selectedSyllabus}
                onChange={(event) => setSyllabusExam(event.target.value)}
                className="max-w-full rounded-lg border border-portal-control bg-portal-surface px-2.5 py-1.5 text-xs font-semibold text-portal-text"
              >
                {!syllabusOptions.some(option => option.value === selectedSyllabus) && (
                  <option value={selectedSyllabus}>{selectedExam?.name || selectedSyllabus.toUpperCase()}</option>
                )}
                {syllabusOptions.map(option => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>

            {isSharedPractice && (
              <p className="text-sm text-portal-muted">Showing shared practice questions from subjects without an exam assignment.</p>
            )}

            {matchingSubjects.length === 0 ? (
              <p className="bg-portal-surface border border-portal-border rounded-xl p-4 text-sm text-portal-muted">
                No practice subjects are available for this exam.
              </p>
            ) : currentExamStyle === "mec-ug" ? (
              /* MEC-UG specific practice list: Physics, Chemistry, Botany, Zoology, MAT using subject tabs */
              <div className="space-y-4" id="mec-ug-syllabus-view">
                {/* Subject Tabs in place of PG preclinical/clinical/short */}
                <div className="flex bg-portal-surface p-1 rounded-xl border border-portal-border flex-wrap sm:flex-nowrap gap-1">
                  {MEC_UG_CLASSIFICATION_DYNAMIC.map(cat => {
                    const weight = MEC_UG_SUBJECT_WEIGHTS_DYNAMIC[cat.subject] || 0;
                    return (
                      <button
                        key={cat.subject}
                        onClick={() => {
                          setUgSubjectTab(cat.subject);
                          handleSelectSubject(cat.subject);
                        }}
                        className={`flex-1 py-1.5 px-2 text-center rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 min-w-[70px] ${
                          ugSubjectTab === cat.subject
                            ? "border-portal-brand/40 bg-portal-brand/15 text-portal-brand shadow-md"
                            : "text-portal-muted hover:text-portal-secondary"
                        }`}
                      >
                        <div className="flex items-center gap-1">
                          <span>{cat.icon}</span>
                          <span>{cat.subject}</span>
                        </div>
                        <span className="text-[9px] px-1 py-0.5 rounded bg-portal-inset font-mono text-portal-brand">
                          {weight}M
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Subject Overview & Topics Below */}
                {(() => {
                  const currentCat = MEC_UG_CLASSIFICATION_DYNAMIC.find(cat => cat.subject === ugSubjectTab) || MEC_UG_CLASSIFICATION_DYNAMIC[0];
                  if (!currentCat) return null;
                  const subjCount = classifiedPool.subjectMap.get(currentCat.subject)?.length || 0;
                  const isSubjectOnlySelected = selectedSubject === currentCat.subject && !selectedTopic;
                  const subjectWeight = MEC_UG_SUBJECT_WEIGHTS_DYNAMIC[currentCat.subject] || 0;

                  return (
                    <div className="space-y-4">
                      {/* Active Subject Folder Status */}
                      <div className="bg-portal-surface border border-portal-border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <span className="text-[9px] text-portal-brand font-extrabold tracking-wider uppercase block">
                            {isSharedPractice ? "Active Subject" : "MEC-UG Active Subject"}
                          </span>
                          <h3 className="text-sm font-black text-portal-text flex items-center gap-1.5 mt-0.5">
                            <span>{currentCat.icon}</span>
                            <span>{currentCat.subject} Pool</span>
                            <span className="text-[9px] bg-portal-brand/20 text-portal-brand px-2 py-0.5 rounded-full border border-portal-brand/30 font-extrabold font-mono ml-1.5">
                              {subjectWeight} Marks Weightage
                            </span>
                          </h3>
                          <p className="text-[11px] text-portal-muted mt-0.5">
                            {subjCount} standard and premium MCQs indexed for self-assessment.
                          </p>
                        </div>
                        <button
                          onClick={() => handleSelectSubject(currentCat.subject)}
                          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                            isSubjectOnlySelected
                              ? "border-portal-brand/40 bg-portal-brand/15 text-portal-brand shadow ring-1 ring-portal-brand"
                              : "bg-portal-inset hover:bg-portal-hover text-portal-secondary border border-portal-border"
                          }`}
                        >
                          🎯 Practice Entire Subject
                        </button>
                      </div>

                      {/* Topics below */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {currentCat.topics.map((top: UGTopic) => {
                          const topicCount = classifiedPool.topicMap.get(currentCat.subject)?.get(nameKey(top.name))?.length || 0;
                          const isTopicSelected = selectedTopic === top.name;
                          const topicWeight = top.weight || 0;

                          return (
                            <button
                              key={top.name}
                              onClick={() => handleSelectTopic(currentCat.subject, top.name)}
                              className={`p-4 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer group ${
                                isTopicSelected
                                  ? "bg-portal-brand/10 border-portal-brand text-portal-text ring-1 ring-portal-brand"
                                  : "bg-portal-surface border-portal-border text-portal-muted hover:border-portal-border hover:text-portal-text"
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <span className="text-xl filter drop-shadow group-hover:scale-110 transition-transform">
                                  {top.icon}
                                </span>
                                <div>
                                  <span className="text-xs font-bold leading-snug text-portal-text group-hover:text-portal-brand transition-colors block">
                                    {top.name}
                                  </span>
                                  <span className="text-[9px] text-portal-brand font-bold block mt-0.5">
                                    Weightage: {topicWeight} Marks
                                  </span>
                                </div>
                              </div>
                              <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-portal-inset border border-portal-border text-portal-secondary font-mono">
                                {topicCount} MCQs
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : (
              /* Standard MEC-PG / clinical list */
              <div className="space-y-4">
                {/* Dynamic Category Tabs */}
                {Object.keys(SUBJECTS_CLASSIFICATION_DYNAMIC).length > 0 && (
                  <div className="flex bg-portal-surface p-1 rounded-xl border border-portal-border overflow-x-auto custom-scrollbar">
                    {Object.keys(SUBJECTS_CLASSIFICATION_DYNAMIC).map(tab => (
                      <button
                        key={tab}
                        onClick={() => setPreclinicalTab(tab)}
                        className={`flex-1 min-w-[100px] py-1.5 px-3 text-center rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                          preclinicalTab === tab
                            ? "border-portal-brand/40 bg-portal-brand/15 text-portal-brand shadow-md"
                            : "text-portal-muted hover:text-portal-secondary"
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                )}

                {/* Grid of subjects */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {(SUBJECTS_CLASSIFICATION_DYNAMIC[preclinicalTab] || []).map((subject: SubjectItem) => {
                    const count = classifiedPool.subjectMap.get(subject.name)?.length || 0;
                    const isSelected = selectedSubject === subject.name;
                    const pgWeight = MEC_PG_SUBJECT_WEIGHTS_DYNAMIC[subject.name] || 0;

                    return (
                      <button
                        key={subject.name}
                        onClick={() => handleSelectSubject(subject.name)}
                        className={`relative p-4 rounded-xl text-left border transition-all cursor-pointer flex flex-col justify-between h-28 group ${
                          isSelected
                            ? "bg-portal-brand/15 border-portal-brand text-portal-text ring-1 ring-portal-brand"
                            : "bg-portal-surface hover:bg-portal-hover border-portal-border text-portal-secondary"
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="text-2xl filter drop-shadow group-hover:scale-110 transition-transform">
                            {subject.icon}
                          </span>
                          <div className="flex flex-col items-end gap-1 font-mono">
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-portal-inset border border-portal-border text-portal-secondary">
                              {count} MCQs
                            </span>
                            <span className="text-[8px] font-black text-portal-accent bg-portal-accent/10 border border-portal-accent/20 px-1 py-0.2 rounded">
                              {pgWeight} Marks
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <h3 className="font-bold text-xs leading-snug group-hover:text-portal-text">
                            {subject.name}
                          </h3>
                          <div className="flex items-center gap-1 text-[9px] text-portal-muted font-medium">
                            <span>Syllabus Workout</span>
                            <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Config Panel */}
          <div className="lg:col-span-1">
            {selectedSubject ? (
              <div className="bg-portal-surface border border-portal-border p-5 rounded-2xl space-y-5 relative overflow-hidden" id="practice-config-panel">
                <div className="absolute right-0 top-0 w-24 h-24 bg-portal-brand/5 rounded-full blur-2xl pointer-events-none" />
                
                <div className="space-y-1.5 border-b border-portal-border pb-4">
                  <span className="text-[9px] text-portal-brand font-bold uppercase tracking-wider block">Target Configuration</span>
                  <h2 className="text-base font-extrabold text-portal-text leading-tight">
                    {selectedTopic ? `${selectedTopic}` : `${selectedSubject}`}
                  </h2>
                  <span className="text-[10px] text-portal-muted font-semibold uppercase block">
                    {selectedTopic ? `${selectedSubject} Branch` : "Whole Subject Pool"}
                  </span>
                </div>

                {/* Count Selector */}
                <div className="space-y-2">
                  <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider">
                    Number of Questions
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[5, 10, 20, Math.min(50, selectedPoolSize)].filter((v, i, self) => v > 0 && self.indexOf(v) === i && v <= selectedPoolSize).map((count) => (
                      <button
                        key={count}
                        onClick={() => setCustomCount(count)}
                        className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          selectedCount === count
                            ? "border-portal-brand/40 bg-portal-brand/15 text-portal-brand"
                            : "bg-portal-inset text-portal-muted border border-portal-border hover:text-portal-secondary"
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                  
                  {/* Custom input slider */}
                  <div className="pt-2">
                    <div className="flex justify-between text-[10px] text-portal-muted font-semibold">
                      <span>Range: 1</span>
                      <span>Selected: {selectedCount} MCQ</span>
                      <span>Max Available: {selectedPoolSize}</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max={selectedPoolSize > 0 ? selectedPoolSize : 1}
                      value={selectedCount || 1}
                      disabled={selectedPoolSize === 0}
                      onChange={(e) => setCustomCount(parseInt(e.target.value) || 1)}
                      className="w-full accent-violet-500 mt-1 cursor-pointer h-1.5 bg-transparent rounded-lg appearance-none"
                    />
                  </div>
                </div>

                {/* Mode Selector */}
                <div className="space-y-2">
                  <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider">
                    Select Practice Mode
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setCustomMode("tutor")}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                        customMode === "tutor"
                          ? "bg-portal-accent/10 border-portal-accent text-portal-accent"
                          : "bg-portal-inset border-portal-border text-portal-muted hover:text-portal-secondary"
                      }`}
                    >
                      <BookOpen className="w-4 h-4 mb-2 text-portal-accent shrink-0" />
                      <span className="font-bold text-xs block">Tutor Mode</span>
                      <span className="text-[9px] text-portal-muted mt-1 leading-normal">
                        Immediate explanation feedback after each question.
                      </span>
                    </button>

                    <button
                      onClick={() => setCustomMode("timed")}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                        customMode === "timed"
                          ? "bg-portal-brand/10 border-portal-brand text-portal-brand"
                          : "bg-portal-inset border-portal-border text-portal-muted hover:text-portal-secondary"
                      }`}
                    >
                      <Clock className="w-4 h-4 mb-2 text-portal-brand shrink-0" />
                      <span className="font-bold text-xs block">Timed Mode</span>
                      <span className="text-[9px] text-portal-muted mt-1 leading-normal">
                        Simulate rigorous board conditions under strict clock limit.
                      </span>
                    </button>
                  </div>
                </div>

                {/* Start Action */}
                <button
                  onClick={handleStartWorkout}
                  disabled={selectedPoolSize === 0}
                  className="w-full portal-primary-button disabled:opacity-45 font-extrabold text-xs py-3.5 px-4 rounded-xl transition-all shadow-lg hover:shadow-violet-600/15 flex items-center justify-center gap-2 cursor-pointer group"
                >
                  <Play className="w-3.5 h-3.5 fill-white group-hover:translate-x-0.5 transition-transform" /> 
                  {selectedPoolSize === 0 ? "No questions available" : "Start Practice Session"}
                </button>
              </div>
            ) : (
              <div className="bg-portal-surface border border-portal-border p-8 rounded-2xl text-center space-y-4" id="practice-empty-config">
                <div className="bg-portal-inset w-12 h-12 rounded-xl border border-portal-border flex items-center justify-center mx-auto text-portal-muted">
                  <Sliders className="w-5 h-5 text-portal-brand" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-bold text-portal-text text-xs">Configure Workout</h3>
                  <p className="text-[11px] text-portal-muted leading-normal text-center">
                    Tap on any subject branch or topic on the left to configure custom size and start practice.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Student Creator Hub tab */}
      {activeTab === "creator" && (
        <div className="bg-portal-surface border border-portal-border p-6 rounded-2xl space-y-6">
          <div className="space-y-1 border-b border-portal-border pb-4">
            <h2 className="text-lg font-black text-portal-text flex items-center gap-2">
              🚀 Student Editorial Board - Question Builder Portal
            </h2>
            <p className="text-xs text-portal-muted leading-relaxed">
              Design your own premium mock exam questions using the Google Docs-style rich text formatting editor! Your submission is saved to the review queue, where administrators can proofread, format-check, and officially merge into the question pool chronologically.
            </p>
          </div>

          {formSuccessMessage && (
            <div className="bg-portal-brand/15 border border-portal-brand/30 p-4 rounded-xl text-portal-brand text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-portal-brand" />
              <div>
                <p className="font-bold">Submission Confirmed!</p>
                <p className="leading-relaxed mt-0.5">{formSuccessMessage}</p>
              </div>
            </div>
          )}

          {/* Sub-tab Navigation */}
          <div className="flex bg-portal-inset p-1 rounded-xl border border-portal-border justify-between items-center px-3 py-1.5 mb-2 select-none flex-wrap gap-2">
            <span className="text-[10px] font-bold text-portal-muted uppercase tracking-wider">
              Drafting Workspace Mode
            </span>
            <div className="flex gap-1 bg-portal-surface p-0.5 rounded-lg border border-portal-border flex-wrap">
              <button
                type="button"
                onClick={() => setCreatorMode("interactive")}
                className={`px-3 py-1 text-[10px] font-bold rounded transition-colors cursor-pointer ${
                  creatorMode === "interactive"
                    ? "border-portal-brand/40 bg-portal-brand/15 text-portal-brand shadow"
                    : "text-portal-muted hover:text-portal-secondary"
                }`}
              >
                ✍️ Write Interactively
              </button>
              <button
                type="button"
                onClick={() => setCreatorMode("bulk")}
                className={`px-3 py-1 text-[10px] font-bold rounded transition-colors cursor-pointer ${
                  creatorMode === "bulk"
                    ? "border-portal-brand/40 bg-portal-brand/15 text-portal-brand shadow"
                    : "text-portal-muted hover:text-portal-secondary"
                }`}
              >
                📥 Bulk CSV Upload
              </button>
              <button
                type="button"
                onClick={() => setCreatorMode("custom-set")}
                className={`px-3 py-1 text-[10px] font-bold rounded transition-colors cursor-pointer ${
                  creatorMode === "custom-set"
                    ? "border-portal-brand/40 bg-portal-brand/15 text-portal-brand shadow"
                    : "text-portal-muted hover:text-portal-secondary"
                }`}
              >
                🛠️ Build Custom Set
              </button>
            </div>
          </div>

          {creatorMode === "interactive" && (
            <form onSubmit={handleAddUserDraft} className="space-y-5">
              <div className={`grid grid-cols-1 ${currentExamStyle === "mec-ug" ? "md:grid-cols-2" : "md:grid-cols-1"} gap-4`}>
                <div>
                  <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider mb-2">
                    Syllabus Subject Tag
                  </label>
                  <select
                    value={draftSubject}
                    onChange={(e) => setDraftSubject(e.target.value)}
                    className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-xs text-portal-text focus:outline-none focus:border-portal-brand"
                  >
                    {creatorSubjects.map((sub) => (
                      <option key={sub} value={sub}>{sub}</option>
                    ))}
                  </select>
                </div>

                {currentExamStyle === "mec-ug" && (
                  <div>
                    <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider mb-2">
                      Topic Tag (MEC-UG chapter)
                    </label>
                    <select
                      value={draftTopic}
                      onChange={(e) => setDraftTopic(e.target.value)}
                      className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-xs text-portal-text focus:outline-none focus:border-portal-brand"
                    >
                      {dynamicTopics.map(topic => (
                        <option key={topic} value={topic}>{topic}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Question Rich editor */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider">
                  Question Text (Supports Rich Table, Diagram, and Process Flowcharts)
                </label>
                <RichTextEditor 
                  value={draftText} 
                  onChange={setDraftText} 
                  placeholder="Compose your high-yield board question. Use B, I, U, Highlighter, tables or diagrams to format..." 
                />
              </div>

              {/* Options Input Block */}
              <div className="space-y-3">
                <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider">
                  Four MCQ Answer Options
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {draftOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-portal-inset border border-portal-border p-2 rounded-xl">
                      <span className="w-5 h-5 rounded-full bg-portal-surface border border-portal-border text-[10px] font-bold text-portal-muted flex items-center justify-center select-none">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const copy = [...draftOptions];
                          copy[idx] = e.target.value;
                          setDraftOptions(copy);
                        }}
                        placeholder={`Option ${String.fromCharCode(65 + idx)} text`}
                        className="bg-transparent flex-1 focus:outline-none text-xs text-portal-text placeholder:text-portal-muted"
                      />
                      <input
                        type="radio"
                        name="correctIndex"
                        checked={draftCorrectIdx === idx}
                        onChange={() => setDraftCorrectIdx(idx)}
                        className="accent-violet-500 w-4 h-4 cursor-pointer"
                        title="Set as correct option"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Explanation Rich Editor */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider">
                  Detailed Medical Explanation & Rationales (Supports Tables and diagrams)
                </label>
                <RichTextEditor 
                  value={draftExplanation} 
                  onChange={setDraftExplanation} 
                  placeholder="Describe why the designated option is correct, and why other choices are clinical distractors. Insert diagnostic flowcharts/tables to expand study retention..." 
                />
              </div>

              <button
                type="submit"
                className="w-full portal-primary-button font-extrabold text-xs py-3.5 px-4 rounded-xl transition-all shadow-lg hover:shadow-violet-600/15 flex items-center justify-center gap-2 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" /> Submit Proposed MCQ for Editorial Board Review
              </button>
            </form>
          )}

          {creatorMode === "bulk" && (
            <div className="space-y-5">
              <div className={`grid grid-cols-1 ${currentExamStyle === "mec-ug" ? "md:grid-cols-2" : "md:grid-cols-1"} gap-4`}>
                <div>
                  <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider mb-2">
                    Target Subject Tag
                  </label>
                  <select
                    value={bulkSubject}
                    onChange={(e) => setBulkSubject(e.target.value)}
                    className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-xs text-portal-text focus:outline-none focus:border-portal-brand"
                  >
                    {creatorSubjects.map((sub) => (
                      <option key={sub} value={sub}>{sub}</option>
                    ))}
                  </select>
                </div>

                {currentExamStyle === "mec-ug" && (
                  <div>
                    <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider mb-2">
                      Target Topic Tag (MEC-UG chapter)
                    </label>
                    <select
                      value={bulkTopic}
                      onChange={(e) => setBulkTopic(e.target.value)}
                      className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-xs text-portal-text focus:outline-none focus:border-portal-brand"
                    >
                      {dynamicBulkTopics.map(topic => (
                        <option key={topic} value={topic}>{topic}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Drag-and-drop / select block */}
              <div className="border-2 border-dashed border-portal-border rounded-2xl p-8 text-center hover:border-portal-border transition-all bg-portal-inset relative group">
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleBulkCSVUpload}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  title="Select CSV sheet for bulk MCQs"
                />
                <FileSpreadsheet className="w-10 h-10 mx-auto mb-3 text-portal-brand group-hover:scale-110 transition-transform" />
                <p className="text-xs font-bold text-portal-text mb-1">Drag & drop your CSV file here, or click to browse</p>
                <p className="text-[10px] text-portal-muted max-w-md mx-auto leading-relaxed">
                  Row order format should be: <span className="text-portal-brand font-mono">Question Text, Option A, Option B, Option C, Option D, Correct Option (Index 0-3 or A-D), Explanation</span>
                </p>
              </div>

              {bulkFileError && (
                <div className="p-3 bg-portal-danger/10 border border-portal-danger/20 text-portal-danger text-xs rounded-xl">
                  <span>⚠️ {bulkFileError}</span>
                </div>
              )}

              {bulkParsedQuestions.length > 0 && (
                <div className="space-y-4 bg-portal-inset p-5 rounded-2xl border border-portal-border">
                  <div className="flex items-center justify-between border-b border-portal-border pb-3">
                    <div>
                      <h4 className="text-xs font-bold text-portal-text flex items-center gap-1.5">
                        <Check className="w-4 h-4 text-portal-brand" /> Extracted MCQs List
                      </h4>
                      <p className="text-[10px] text-portal-muted mt-0.5">Parsed {bulkParsedQuestions.length} MCQs successfully. Ready for operations.</p>
                    </div>
                    <span className="text-[10px] font-black bg-portal-brand/15 text-portal-brand border border-portal-brand/20 px-2.5 py-1 rounded-full font-mono">
                      {bulkParsedQuestions.length} Questions Selected
                    </span>
                  </div>

                  {/* Live Preview List */}
                  <div className="max-h-52 overflow-y-auto space-y-3 pr-1 text-left">
                    {bulkParsedQuestions.map((q, idx) => (
                      <div key={idx} className="bg-portal-inset border border-portal-border p-3 rounded-xl space-y-2">
                        <p className="text-xs font-semibold text-portal-secondary">
                          <span className="text-portal-brand">Q{idx + 1}:</span> {q.questionText}
                        </p>
                        <div className="grid grid-cols-2 gap-1.5 text-[10px] text-portal-muted pl-4 font-mono">
                          <div>A) {q.options[0]}</div>
                          <div>B) {q.options[1]}</div>
                          <div>C) {q.options[2]}</div>
                          <div>D) {q.options[3]}</div>
                        </div>
                        <div className="text-[10px] text-portal-muted flex items-center gap-2 border-t border-portal-border pt-1.5 font-mono">
                          <span className="text-portal-brand font-bold">✓ Correct: Option {String.fromCharCode(65 + q.correctOptionIndex)}</span>
                          <span>• Explanation: {q.explanation}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Operations */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={practiceBulkQuestions}
                      className="portal-primary-button font-extrabold text-xs py-3 px-4 rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" /> Start Practice with {bulkParsedQuestions.length} MCQs Now
                    </button>

                    <button
                      type="button"
                      onClick={submitBulkToReview}
                      className="portal-primary-button font-extrabold text-xs py-3 px-4 rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <PlusCircle className="w-3.5 h-3.5" /> Bulk Submit Proposed MCQs for Review
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {creatorMode === "custom-set" && (
            <div className="space-y-6 text-left">
              {/* Complete Set Import/Export Portal */}
              <div className="bg-portal-surface border border-portal-border p-5 rounded-2xl space-y-4">
                <div className="flex justify-between items-center flex-wrap gap-2">
                  <div>
                    <h4 className="text-xs font-black text-portal-text flex items-center gap-1.5">
                      <FileSpreadsheet className="w-4 h-4 text-portal-brand" /> Share & Import Complete Custom Sets
                    </h4>
                    <p className="text-[10px] text-portal-muted mt-0.5">Quickly upload an entire pre-configured JSON set, or export your current progress as a shareable file.</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Import Button */}
                  <div className="relative border border-dashed border-portal-border rounded-xl p-4 bg-portal-inset text-center hover:border-portal-brand/50 transition-colors flex flex-col items-center justify-center gap-1.5 cursor-pointer">
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleFullSetJSONUpload}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      title="Upload a custom set JSON file"
                    />
                    <Upload className="w-5 h-5 text-portal-brand" />
                    <p className="text-[11px] font-bold text-portal-text">Upload Complete Set File (.json)</p>
                    <p className="text-[9px] text-portal-muted">Restore or import a previously exported exam set instantly</p>
                  </div>

                  {/* Export Button */}
                  <button
                    type="button"
                    onClick={handleExportDraftSet}
                    className="border border-portal-border hover:border-portal-brand/30 rounded-xl p-4 bg-portal-inset hover:bg-portal-hover text-center transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer"
                    title="Download your currently constructed set as a JSON file"
                  >
                    <Share className="w-5 h-5 text-portal-brand" />
                    <p className="text-[11px] font-bold text-portal-text">Export Current Draft Set (.json)</p>
                    <p className="text-[9px] text-portal-muted">Download your constructed questions to share with peers</p>
                  </button>
                </div>
              </div>

              {/* Set Settings Card */}
              <div className="bg-portal-surface border border-portal-border p-5 rounded-2xl space-y-4">
                <span className="text-[10px] text-portal-brand font-extrabold uppercase tracking-wider block font-sans">Custom Set Configuration</span>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider mb-2">
                      Custom Set Title
                    </label>
                    <input
                      type="text"
                      value={customSetName}
                      onChange={(e) => setCustomSetName(e.target.value)}
                      placeholder="e.g., General Speed Run"
                      className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-xs text-portal-text focus:outline-none focus:border-portal-brand font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider mb-2">
                      Exam Type Target
                    </label>
                    <select
                      value={customSetExamType}
                      onChange={(e) => setCustomSetExamType(e.target.value)}
                      className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-xs text-portal-text focus:outline-none focus:border-portal-brand cursor-pointer"
                    >
                      <option value="mec-ug">MEC-UG (Common Entrance)</option>
                      <option value="mec-pg">MEC-PG (Post-Graduate)</option>
                      <option value="nmcle">NMCLE (Licensing Exam)</option>
                      <option value="ku-mcq">Kathmandu University MCQs</option>
                      <option value="loksewa">Lok Sewa MCQs</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider mb-2">
                      Set Duration (Minutes)
                    </label>
                    <input
                      type="number"
                      value={customSetDuration}
                      onChange={(e) => setCustomSetDuration(e.target.value)}
                      placeholder="e.g., 60"
                      className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-xs text-portal-text focus:outline-none focus:border-portal-brand font-medium"
                    />
                  </div>
                </div>
              </div>

              {/* Add Questions Control Board */}
              <div className="bg-portal-surface border border-portal-border p-5 rounded-2xl space-y-4">
                <div className="flex justify-between items-center border-b border-portal-border pb-3 flex-wrap gap-2">
                  <span className="text-[10px] text-portal-brand font-extrabold uppercase tracking-wider block">Add MCQs to Draft Set</span>
                  <button
                    type="button"
                    onClick={() => setCustomSetShowPaste(!customSetShowPaste)}
                    className="text-[10px] font-extrabold bg-portal-surface hover:bg-portal-hover text-portal-secondary px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <span>{customSetShowPaste ? "✍️ Switch to Manual Form" : "📋 Paste Excel / Upload CSV"}</span>
                  </button>
                </div>

                {customSetShowPaste ? (
                  <div className="space-y-4">
                    {/* Excel Paste area */}
                    <div className="space-y-2">
                      <div className="flex justify-between flex-wrap gap-2">
                        <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider">
                          Paste Excel/Spreadsheet Table Rows (Tab-Separated)
                        </label>
                        <span className="text-[9px] text-portal-muted font-mono">
                          Format: Question | OptA | OptB | OptC | OptD | Correct Index (0-3 / A-D) | Explanation
                        </span>
                      </div>
                      <textarea
                        value={customSetPasteText}
                        onChange={(e) => setCustomSetPasteText(e.target.value)}
                        placeholder="Paste copied Excel/Sheets rows directly here..."
                        className="w-full h-32 bg-portal-inset border border-portal-border rounded-xl p-3 text-xs text-portal-text focus:outline-none focus:border-portal-brand font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          parseCustomSetExcelText(customSetPasteText);
                          setCustomSetPasteText("");
                        }}
                        className="portal-primary-button font-bold text-[11px] px-4 py-2 rounded-lg cursor-pointer transition-colors"
                      >
                        Parse & Append Clipboard Rows
                      </button>
                    </div>

                    <div className="relative flex items-center justify-center py-2">
                      <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-portal-border" /></div>
                      <span className="relative bg-portal-surface px-3 text-[10px] font-extrabold text-portal-muted uppercase tracking-widest">OR</span>
                    </div>

                    {/* CSV upload inside Custom Set */}
                    <div className="border border-dashed border-portal-border rounded-xl p-6 text-center hover:border-portal-border transition-all bg-portal-inset relative group">
                      <input
                        type="file"
                        accept=".csv,.txt"
                        onChange={handleCustomSetCSVUpload}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                      <FileSpreadsheet className="w-8 h-8 mx-auto mb-2 text-portal-brand" />
                      <p className="text-xs font-bold text-portal-text mb-0.5">Upload a CSV or TSV File</p>
                      <p className="text-[9px] text-portal-muted font-mono">Same columns order: Question, Option A, B, C, D, Key (0-3), Explanation</p>
                    </div>
                  </div>
                ) : (
                  /* Manual single question add */
                  <form onSubmit={handleAddManualCustomQuestion} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider mb-1.5">
                          Question Subject Pool
                        </label>
                        <select
                          value={customSetManualSubject}
                          onChange={(e) => setCustomSetManualSubject(e.target.value)}
                          className="w-full bg-portal-inset border border-portal-border rounded-lg p-2 text-xs text-portal-text focus:outline-none focus:border-portal-brand cursor-pointer"
                        >
                          {creatorSubjects.map((sub) => (
                            <option key={sub} value={sub}>{sub}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider mb-1.5">
                          Question Topic Tag
                        </label>
                        <input
                          type="text"
                          value={customSetManualTopic}
                          onChange={(e) => setCustomSetManualTopic(e.target.value)}
                          placeholder="e.g., Osteology Basics"
                          className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-xs text-portal-text focus:outline-none focus:border-portal-brand font-medium"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider mb-2">
                        MCQ Stem / Question Text
                      </label>
                      <input
                        type="text"
                        value={customSetManualText}
                        onChange={(e) => setCustomSetManualText(e.target.value)}
                        placeholder="Enter the question stem here..."
                        className="w-full bg-portal-inset border border-portal-border rounded-lg p-2.5 text-xs text-portal-text focus:outline-none focus:border-portal-brand font-medium"
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider">
                        Designated Distractors & Option Answers (Select key radio)
                      </label>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {customSetManualOptions.map((opt, idx) => (
                          <div key={idx} className="flex items-center gap-3 bg-portal-inset border border-portal-border px-3 py-2 rounded-xl focus-within:border-portal-brand/50 transition-all">
                            <span className="text-xs font-black text-portal-muted font-mono">{String.fromCharCode(65 + idx)}</span>
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => {
                                const copy = [...customSetManualOptions];
                                copy[idx] = e.target.value;
                                setCustomSetManualOptions(copy);
                              }}
                              placeholder={`Option ${String.fromCharCode(65 + idx)} text`}
                              className="bg-transparent flex-1 focus:outline-none text-xs text-portal-text placeholder:text-portal-muted font-medium"
                            />
                            <input
                              type="radio"
                              name="customCorrectIndex"
                              checked={customSetManualCorrect === idx}
                              onChange={() => setCustomSetManualCorrect(idx)}
                              className="accent-violet-500 w-4 h-4 cursor-pointer"
                              title="Designate as correct key option"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-portal-muted uppercase tracking-wider mb-2">
                        Rationales / Detailed Medical Explanation
                      </label>
                      <textarea
                        value={customSetManualExplanation}
                        onChange={(e) => setCustomSetManualExplanation(e.target.value)}
                        placeholder="Provide deep clinical explanation..."
                        className="w-full h-20 bg-portal-inset border border-portal-border rounded-lg p-2.5 text-xs text-portal-text focus:outline-none focus:border-portal-brand font-medium"
                      />
                    </div>

                    <button
                      type="submit"
                      className="portal-primary-button font-extrabold text-[11px] px-4 py-2.5 rounded-xl cursor-pointer transition-colors flex items-center gap-1.5"
                    >
                      <PlusCircle className="w-3.5 h-3.5" /> Append MCQ to Custom Set List
                    </button>
                  </form>
                )}
              </div>

              {/* Questions Preview Board */}
              {customSetQuestions.length > 0 && (
                <div className="bg-portal-surface border border-portal-border p-5 rounded-2xl space-y-4">
                  <div className="flex justify-between items-center border-b border-portal-border pb-2.5 flex-wrap gap-2">
                    <div>
                      <h4 className="text-xs font-black text-portal-text flex items-center gap-1.5">
                        <Check className="w-4 h-4 text-portal-brand" /> Set Preview ({customSetQuestions.length} Questions)
                      </h4>
                      <p className="text-[10px] text-portal-muted mt-0.5">Verify your questions list before compilation.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCustomSetQuestions([])}
                      className="text-[10px] font-bold text-portal-danger hover:text-portal-danger transition-colors cursor-pointer"
                    >
                      Clear All Questions
                    </button>
                  </div>

                  <div className="max-h-56 overflow-y-auto space-y-3 pr-1 text-left">
                    {customSetQuestions.map((q, idx) => (
                      <div key={q.id} className="bg-portal-inset border border-portal-border p-3.5 rounded-xl space-y-2 relative">
                        <button
                          type="button"
                          onClick={() => {
                            setCustomSetQuestions(customSetQuestions.filter((_, qIdx) => qIdx !== idx));
                          }}
                          className="absolute right-3 top-3 text-[10px] font-bold text-portal-danger hover:text-portal-danger cursor-pointer"
                        >
                          Remove
                        </button>
                        <p className="text-xs font-bold text-portal-secondary pr-12">
                          <span className="text-portal-brand">Q{idx + 1}:</span> {q.questionText}
                        </p>
                        <div className="grid grid-cols-2 gap-1 px-4 text-[10px] text-portal-muted font-mono">
                          <div>A) {q.options[0]}</div>
                          <div>B) {q.options[1]}</div>
                          <div>C) {q.options[2]}</div>
                          <div>D) {q.options[3]}</div>
                        </div>
                        <div className="text-[10px] text-portal-muted flex items-center gap-2.5 border-t border-portal-border pt-1.5 font-mono">
                          <span className="text-portal-brand font-bold">Key Option: {String.fromCharCode(65 + q.correctOptionIndex)}</span>
                          <span>• Explanation: {q.explanation}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Save button */}
                  <button
                    type="button"
                    onClick={handleSaveCustomSet}
                    className="w-full portal-primary-button font-black text-xs py-3.5 px-4 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                  >
                    💾 Create & Save Custom Set
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Search Question by ID tab */}
      {activeTab === "search" && (
        <div className="bg-portal-surface border border-portal-border p-6 rounded-2xl space-y-6">
          <div className="space-y-1">
            <h2 className="text-lg font-black text-portal-text flex items-center gap-2">
              🔍 Serial Question Explorer
            </h2>
            <p className="text-xs text-portal-muted leading-relaxed">
              Find any item within the entire integrated Nepali Medical syllabus instantly by querying its chronological unique serial ID.
            </p>
          </div>

          <form onSubmit={handleSearchQuestion} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-portal-muted" />
              <input
                type="text"
                placeholder="Type unique ID e.g. MECUG-2501 or MECPG-1001..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-portal-inset border border-portal-border rounded-xl py-2.5 pl-10 pr-4 text-xs text-portal-text focus:outline-none focus:border-portal-brand"
              />
            </div>
            <button
              type="submit"
              className="portal-primary-button px-5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              Search
            </button>
          </form>

          {searchFeedback && (
            <p className="text-xs text-portal-accent font-semibold">{searchFeedback}</p>
          )}

          {searchResult && (
            <div className="bg-portal-inset border border-portal-border p-5 rounded-xl space-y-4 animate-fade-in">
              <div className="flex items-center justify-between border-b border-portal-border pb-2.5">
                <span className="text-[10px] font-black bg-portal-brand/10 border border-portal-brand/20 px-2.5 py-1 rounded-full text-portal-brand font-mono">
                  ID: {searchResult.id}
                </span>
                <span className="text-[10px] text-portal-muted font-semibold font-mono">
                  {searchResult.subject} {searchResult.topic ? `• ${searchResult.topic}` : ""}
                </span>
              </div>

              <div 
                className="text-xs text-portal-text font-bold leading-relaxed"
                dangerouslySetInnerHTML={{ __html: searchResult.questionText }}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2">
                {searchResult.options.map((opt, i) => (
                  <div 
                    key={i}
                    className={`p-2.5 rounded-lg border text-[11px] flex items-center gap-2 ${
                      i === searchResult.correctOptionIndex
                        ? "bg-portal-brand/10 border-portal-brand/20 text-portal-brand"
                        : "bg-portal-surface border-portal-border text-portal-muted"
                    }`}
                  >
                    <span className="font-bold text-[10px] uppercase font-mono">{String.fromCharCode(65 + i)})</span>
                    <span>{opt}</span>
                    {i === searchResult.correctOptionIndex && (
                      <Check className="w-3.5 h-3.5 text-portal-brand ml-auto shrink-0" />
                    )}
                  </div>
                ))}
              </div>

              <button
                onClick={() => startSingleQuestionPractice(searchResult)}
                className="bg-portal-brand/10 hover:bg-portal-brand/20 text-portal-brand border border-portal-brand/20 w-full py-2.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer mt-2"
              >
                <Play className="w-3 h-3 fill-portal-brand" /> Start Quick Practice Session for this MCQ
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
