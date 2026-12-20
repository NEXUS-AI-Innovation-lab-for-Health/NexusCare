import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Download, Paperclip, Plus, Printer, RefreshCw, Trash2, Upload } from 'lucide-react';
import { api } from '../services/api';
import { getStoredUser } from '../services/auth';

interface Version { validatedAt: string; validatedByName: string; proposal: string; responsible: string; dueDate: string | null; question: string; quorumJustification: string | null }
interface Transmission { recipient: string; date: string; byName: string; validatedAt: string }
interface RcpCase {
    id: string; patientFirstName: string; patientLastName: string; question: string; status: string;
    proposal: string; responsible: string; dueDate: string | null; validatedAt: string | null; validatedByName: string | null;
    quorumJustification: string | null; versions: Version[]; transmissions: Transmission[];
}
interface Attendance { userId: string; name: string; specialty: string; present: boolean; joinedAt: string | null; leftAt: string | null }
interface Overview {
    meeting: { id: string; subject: string; scheduledDate: string; time: string };
    canManage: boolean;
    cases: RcpCase[];
    report: { content: string; authorName: string; updatedAt: string } | null;
    attendance: Attendance[];
    quorum: { required: number; presentSpecialties: string[]; invitedSpecialties: string[]; reached: boolean };
}
interface Attachment { id: string; originalName: string; size: number; uploaderId: string; uploaderName: string; createdAt: string }

const STATUS: Record<string, string> = { a_examiner: 'À examiner', examine: 'Examiné', reporte: 'Reporté' };
const card = 'rounded-2xl border border-white/10 bg-white/5 p-5 space-y-4';
const input = 'w-full bg-slate-900/70 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 disabled:opacity-70';
const primary = 'inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium disabled:opacity-50 cursor-pointer';
const secondary = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-sm disabled:opacity-40 cursor-pointer';

const day = (value: string | null) => (value ? new Date(value).toLocaleDateString('fr-FR', { timeZone: 'UTC' }) : '—');
const moment = (value: string | null) => (value ? new Date(value).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const time = (value: string | null) => (value ? new Date(value).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—');
const draftOf = (c: RcpCase) => ({
    patientFirstName: c.patientFirstName, patientLastName: c.patientLastName, question: c.question, status: c.status,
    proposal: c.proposal, responsible: c.responsible, dueDate: c.dueDate?.slice(0, 10) ?? '',
});

/** Un dossier de l'ordre du jour et son avis (US-39, US-30, US-45). */
const CaseCard: React.FC<{
    item: RcpCase; index: number; count: number; canManage: boolean; quorumReached: boolean;
    call: (path: string, method: string, body?: unknown, success?: string) => Promise<boolean>;
    move: (index: number, delta: number) => void; print: (item: RcpCase) => void;
}> = ({ item, index, count, canManage, quorumReached, call, move, print }) => {
    const [draft, setDraft] = useState(draftOf(item));
    const [justification, setJustification] = useState('');
    const [recipient, setRecipient] = useState('');
    useEffect(() => setDraft(draftOf(item)), [item]);

    const label = `${item.patientLastName} ${item.patientFirstName}`.trim() || 'Patient à préciser';
    const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(item));
    const field = (key: keyof typeof draft) => ({
        value: draft[key], disabled: !canManage, className: input,
        onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setDraft({ ...draft, [key]: e.target.value }),
    });

    return (
        <article className="rounded-xl border border-white/10 bg-slate-900/40 p-4 space-y-3" aria-label={`Dossier ${label}`}>
            <header className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold flex-1">{index + 1}. {label}</h3>
                <span className="text-xs px-2 py-0.5 rounded-full border border-white/15 text-slate-300">{STATUS[item.status]}</span>
                {item.validatedAt && <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-emerald-300">Avis validé</span>}
                {canManage && (
                    <>
                        <button className={secondary} disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Monter ${label}`}><ArrowUp className="w-4 h-4" /></button>
                        <button className={secondary} disabled={index === count - 1} onClick={() => move(index, 1)} aria-label={`Descendre ${label}`}><ArrowDown className="w-4 h-4" /></button>
                        <button className={secondary} disabled={count === 1} aria-label={`Retirer ${label}`}
                            onClick={() => window.confirm(`Retirer ${label} de l'ordre du jour ?`) && call(`cases/${item.id}`, 'DELETE', undefined, 'Dossier retiré')}>
                            <Trash2 className="w-4 h-4" />
                        </button>
                    </>
                )}
            </header>

            <div className="grid sm:grid-cols-3 gap-3 text-sm">
                <label>Nom du patient<input {...field('patientLastName')} /></label>
                <label>Prénom du patient<input {...field('patientFirstName')} /></label>
                <label>État du dossier
                    <select {...field('status')}>{Object.entries(STATUS).map(([value, text]) => <option key={value} value={value} className="bg-slate-900">{text}</option>)}</select>
                </label>
            </div>
            <label className="block text-sm">Question posée<textarea rows={2} {...field('question')} /></label>
            <label className="block text-sm">Proposition thérapeutique<textarea rows={3} {...field('proposal')} /></label>
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
                <label>Responsable<input {...field('responsible')} /></label>
                <label>Échéance<input type="date" {...field('dueDate')} /></label>
            </div>

            {item.validatedAt && (
                <p className="text-xs text-emerald-300">
                    Validé le {moment(item.validatedAt)} par {item.validatedByName}
                    {item.quorumJustification && <> — sans quorum : {item.quorumJustification}</>}
                </p>
            )}

            {canManage && (
                <div className="flex flex-wrap items-end gap-2">
                    <button className={primary} disabled={!dirty} onClick={() => call(`cases/${item.id}`, 'PATCH', draft, 'Dossier enregistré')}>Enregistrer le dossier</button>
                    {!item.validatedAt && !quorumReached && (
                        <input className={`${input} flex-1 min-w-[14rem]`} value={justification} onChange={(e) => setJustification(e.target.value)}
                            placeholder="Quorum non atteint : justification obligatoire" aria-label="Justification sans quorum" />
                    )}
                    {!item.validatedAt && (
                        <button className={primary} disabled={dirty} title={dirty ? "Enregistrez d'abord le dossier" : undefined}
                            onClick={() => call(`cases/${item.id}/validate`, 'POST', justification ? { justification } : {}, 'Avis validé')}>
                            Valider l'avis
                        </button>
                    )}
                </div>
            )}

            {item.validatedAt && (
                <div className="border-t border-white/10 pt-3 space-y-2">
                    <div className="flex flex-wrap gap-2">
                        <button className={secondary} onClick={() => print(item)}><Printer className="w-4 h-4" />Imprimer / PDF</button>
                        <input className={`${input} flex-1 min-w-[14rem]`} value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="Destinataire (médecin traitant)" aria-label="Destinataire de l'avis" />
                        <button className={secondary} disabled={!recipient.trim()}
                            onClick={async () => { if (await call(`cases/${item.id}/transmissions`, 'POST', { recipient }, 'Transmission enregistrée')) setRecipient(''); }}>
                            Noter la transmission
                        </button>
                    </div>
                    <p className="text-xs text-slate-500">L'envoi se fait hors de l'application ; seule sa trace est conservée ici.</p>
                </div>
            )}
            {item.transmissions.length > 0 && (
                <ul className="text-xs text-slate-300 space-y-1">
                    {item.transmissions.map((t, i) => <li key={i}>Transmis à {t.recipient} le {moment(t.date)} par {t.byName} (avis validé le {moment(t.validatedAt)})</li>)}
                </ul>
            )}
            {item.versions.length > 0 && (
                <details className="text-xs text-slate-400">
                    <summary className="cursor-pointer">Anciennes versions validées ({item.versions.length})</summary>
                    {item.versions.map((v, i) => (
                        <div key={i} className="mt-2 border-l-2 border-white/10 pl-3">
                            <p>Validée le {moment(v.validatedAt)} par {v.validatedByName}</p>
                            <p className="text-slate-300 whitespace-pre-wrap">{v.proposal}</p>
                            <p>Responsable : {v.responsible} · Échéance : {day(v.dueDate)}</p>
                        </div>
                    ))}
                </details>
            )}
        </article>
    );
};

/** Suivi d'une réunion de concertation : présence, quorum, ordre du jour, compte rendu et pièces jointes. */
const SuiviRcp: React.FC = () => {
    const { meetingId = '' } = useParams<{ meetingId: string }>();
    const me = getStoredUser();
    const [data, setData] = useState<Overview | null>(null);
    const [files, setFiles] = useState<Attachment[]>([]);
    const [report, setReport] = useState('');
    const [patient, setPatient] = useState({ patientLastName: '', patientFirstName: '', question: '' });
    const [error, setError] = useState('');
    const [info, setInfo] = useState('');
    const [printed, setPrinted] = useState<RcpCase | null>(null);

    const load = useCallback(async () => {
        try {
            const [overview, attachments] = await Promise.all([api.rcp(meetingId, 'rcp'), api.rcp(meetingId, 'attachments')]);
            setData(overview);
            setFiles(attachments);
        } catch (e: any) {
            setError(e.message);
        }
    }, [meetingId]);

    useEffect(() => { load(); }, [load]);
    useEffect(() => { setReport(data?.report?.content ?? ''); }, [data?.report?.content]);
    useEffect(() => { if (printed) { window.print(); } }, [printed]);

    const call = useCallback(async (path: string, method: string, body?: unknown, success?: string) => {
        setError(''); setInfo('');
        try {
            await api.rcp(meetingId, path, method, body);
            await load();
            if (success) setInfo(success);
            return true;
        } catch (e: any) {
            setError(e.message);
            return false;
        }
    }, [meetingId, load]);

    const move = (index: number, delta: number) => {
        const ids = data!.cases.map((c) => c.id);
        [ids[index], ids[index + delta]] = [ids[index + delta], ids[index]];
        call('cases-order', 'PUT', { ids });
    };

    const exportAttendance = () => {
        // Le préfixe empêche un tableur d'interpréter une cellule comme une formule.
        const cell = (value: string) => `"${(/^[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
        const rows = [['Nom', 'Spécialité', 'Présence', 'Arrivée', 'Départ'],
            ...data!.attendance.map((a) => [a.name, a.specialty, a.present ? 'Présent' : 'Absent', moment(a.joinedAt), moment(a.leftAt)])];
        const blob = new Blob(['﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `presence_${meetingId}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    };

    const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        const form = new FormData();
        form.append('file', file);
        await call('attachments', 'POST', form, 'Pièce jointe ajoutée');
    };

    const download = (a: Attachment) =>
        api.downloadFile(`/meetings/${meetingId}/attachments/${a.id}/file`, a.originalName).catch((e) => setError(e.message));

    if (!data) {
        return (
            <div className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center gap-4">
                <p role={error ? 'alert' : 'status'}>{error || 'Chargement…'}</p>
                <Link to="/meetings" className="text-cyan-400 hover:underline">Retour aux réunions</Link>
            </div>
        );
    }

    const { quorum } = data;

    return (
        <div className="rcp-racine min-h-screen bg-slate-950 text-white">
            {/* À l'impression, seul l'avis sort : le reste de l'écran est retiré de la mise en page. */}
            <style>{`#avis-imprimable{display:none}@media print{body,.rcp-racine{background:#fff!important;min-height:0!important}.rcp-ecran,button[aria-label="Se déconnecter"]{display:none!important}#avis-imprimable{display:block;padding:32px;color:#000;font-size:13px;line-height:1.8}}`}</style>
            <header className="rcp-ecran border-b border-white/10 px-6 py-4 flex items-center gap-4">
                <Link to="/meetings" className="text-slate-400 hover:text-white" aria-label="Retour aux réunions"><ArrowLeft className="w-5 h-5" /></Link>
                <div>
                    <h1 className="text-lg font-semibold">Suivi RCP · {data.meeting.subject}</h1>
                    <p className="text-xs text-slate-400">{day(data.meeting.scheduledDate)} à {data.meeting.time}</p>
                </div>
            </header>

            <main className="rcp-ecran max-w-4xl mx-auto px-4 py-6 space-y-6">
                {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 text-red-300 text-sm px-4 py-2">{error}</div>}
                {info && <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-sm px-4 py-2">{info}</div>}

                <section className={card} aria-label="Présence et quorum">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-medium flex-1">Présence et quorum</h2>
                        <button className={secondary} onClick={load}><RefreshCw className="w-4 h-4" />Actualiser</button>
                        <button className={secondary} onClick={exportAttendance}><Download className="w-4 h-4" />Feuille de présence</button>
                    </div>
                    <p className={`rounded-lg px-4 py-2 text-sm border ${quorum.reached ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300' : 'bg-amber-500/10 border-amber-400/30 text-amber-300'}`}>
                        {quorum.reached ? 'Quorum atteint' : 'Quorum non atteint'} : {quorum.presentSpecialties.length} spécialité(s) présente(s) sur {quorum.required} requises
                        {quorum.presentSpecialties.length > 0 && ` (${quorum.presentSpecialties.join(', ')})`}
                    </p>
                    <ul className="divide-y divide-white/5 text-sm">
                        {data.attendance.map((a) => (
                            <li key={a.userId} className="flex flex-wrap items-center gap-2 py-2">
                                <span className="flex-1">{a.name} <span className="text-slate-500">· {a.specialty}</span></span>
                                <span className={a.present ? 'text-emerald-300' : 'text-slate-500'}>{a.present ? 'Présent' : 'Absent'}</span>
                                {a.present && <span className="text-xs text-slate-400">arrivée {time(a.joinedAt)} · départ {time(a.leftAt)}</span>}
                            </li>
                        ))}
                    </ul>
                </section>

                <section className={card} aria-label="Ordre du jour">
                    <h2 className="font-medium">Ordre du jour et avis</h2>
                    {data.cases.map((item, index) => (
                        <CaseCard key={item.id} item={item} index={index} count={data.cases.length} canManage={data.canManage}
                            quorumReached={quorum.reached} call={call} move={move} print={(c) => setPrinted({ ...c })} />
                    ))}
                    {data.canManage && (
                        <form className="flex flex-wrap gap-2" onSubmit={async (e) => {
                            e.preventDefault();
                            if (await call('cases', 'POST', patient, 'Dossier ajouté')) setPatient({ patientLastName: '', patientFirstName: '', question: '' });
                        }}>
                            <input required className={`${input} !w-40`} placeholder="Nom" aria-label="Nom du nouveau patient" value={patient.patientLastName} onChange={(e) => setPatient({ ...patient, patientLastName: e.target.value })} />
                            <input required className={`${input} !w-40`} placeholder="Prénom" aria-label="Prénom du nouveau patient" value={patient.patientFirstName} onChange={(e) => setPatient({ ...patient, patientFirstName: e.target.value })} />
                            <input className={`${input} flex-1 min-w-[12rem]`} placeholder="Question posée" aria-label="Question du nouveau dossier" value={patient.question} onChange={(e) => setPatient({ ...patient, question: e.target.value })} />
                            <button type="submit" className={primary}><Plus className="w-4 h-4" />Ajouter un dossier</button>
                        </form>
                    )}
                </section>

                <section className={card} aria-label="Compte rendu">
                    <h2 className="font-medium">Compte rendu de la réunion</h2>
                    <textarea rows={7} className={input} value={report} disabled={!data.canManage} onChange={(e) => setReport(e.target.value)}
                        placeholder={data.canManage ? 'Rédigez le compte rendu…' : 'Aucun compte rendu pour le moment.'} aria-label="Texte du compte rendu" />
                    {data.report && <p className="text-xs text-slate-400">Dernière modification le {moment(data.report.updatedAt)} par {data.report.authorName}</p>}
                    {data.canManage && (
                        <button className={primary} disabled={!report.trim() || report === (data.report?.content ?? '')}
                            onClick={() => call('report', 'PUT', { content: report }, 'Compte rendu enregistré')}>
                            Enregistrer le compte rendu
                        </button>
                    )}
                </section>

                <section className={card} aria-label="Pièces jointes">
                    <div className="flex items-center gap-2">
                        <h2 className="font-medium flex-1 flex items-center gap-2"><Paperclip className="w-4 h-4" />Pièces jointes</h2>
                        <label className={primary}><Upload className="w-4 h-4" />Ajouter un fichier
                            <input type="file" className="sr-only" aria-label="Fichier à joindre" accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.dcm" onChange={upload} />
                        </label>
                    </div>
                    <p className="text-xs text-slate-500">PDF, images ou DICOM, 20 Mo au maximum. Réservées aux participants de la réunion.</p>
                    <ul className="divide-y divide-white/5 text-sm">
                        {files.map((a) => (
                            <li key={a.id} className="flex items-center gap-2 py-2">
                                <span className="flex-1 min-w-0 truncate">{a.originalName} <span className="text-xs text-slate-500">· {Math.max(1, Math.round(a.size / 1024))} Ko · {a.uploaderName}</span></span>
                                <button className={secondary} onClick={() => download(a)} aria-label={`Télécharger ${a.originalName}`}><Download className="w-4 h-4" /></button>
                                {(data.canManage || a.uploaderId === me?.id) && (
                                    <button className={secondary} aria-label={`Supprimer ${a.originalName}`}
                                        onClick={() => window.confirm(`Supprimer « ${a.originalName} » ?`) && call(`attachments/${a.id}`, 'DELETE', undefined, 'Pièce jointe supprimée')}>
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                )}
                            </li>
                        ))}
                        {files.length === 0 && <li className="py-2 text-slate-500">Aucune pièce jointe.</li>}
                    </ul>
                </section>
            </main>

            {printed && (
                <div id="avis-imprimable">
                    <h1 style={{ fontSize: 22, fontWeight: 700 }}>Avis de réunion de concertation pluridisciplinaire</h1>
                    <p>{data.meeting.subject} — {day(data.meeting.scheduledDate)} à {data.meeting.time}</p>
                    <p><strong>Patient :</strong> {printed.patientLastName} {printed.patientFirstName}</p>
                    <p><strong>Question posée :</strong> {printed.question || '—'}</p>
                    <p style={{ whiteSpace: 'pre-wrap' }}><strong>Proposition thérapeutique :</strong> {printed.proposal}</p>
                    <p><strong>Responsable :</strong> {printed.responsible} — <strong>Échéance :</strong> {day(printed.dueDate)}</p>
                    <p>Validé le {moment(printed.validatedAt)} par {printed.validatedByName}</p>
                    {printed.quorumJustification && <p><strong>Avis rendu sans quorum :</strong> {printed.quorumJustification}</p>}
                    <p><strong>Présents :</strong> {data.attendance.filter((a) => a.present).map((a) => `${a.name} (${a.specialty})`).join(', ') || 'aucune présence enregistrée'}</p>
                </div>
            )}
        </div>
    );
};

export default SuiviRcp;
