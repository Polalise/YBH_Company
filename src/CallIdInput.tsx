interface Props {label:string;describedBy:string;value:string;invalid:boolean;disabled?:boolean;onChange:(value:string)=>void}
/** One-row textarea: a text input drops pasted line breaks and maxLength cuts the rest, so a different ID could look exact. */
export function CallIdInput({label,describedBy,value,invalid,disabled=false,onChange}:Props){
 return <textarea className="call-id-input" rows={1} wrap="off" aria-label={label} aria-describedby={describedBy} aria-invalid={invalid} value={value} disabled={disabled} onChange={event=>{if(!disabled)onChange(event.currentTarget.value);}} onKeyDown={event=>{if(event.key==='Enter'&&!event.nativeEvent.isComposing)event.preventDefault();}} autoComplete="off" autoCapitalize="none" spellCheck={false}/>;
}
