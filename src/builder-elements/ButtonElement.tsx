import { type FC, type MouseEvent } from 'react';
import type { BuilderElementProps } from '@/types/builder';

const ButtonElement: FC<BuilderElementProps> = ({ id, props, onSelect, isSelected, isEditorMode = true }) => {
    const style = {
        padding: props.padding ?? '10px 15px',
        backgroundColor: props.backgroundColor || '#007bff',
        color: props.color || 'white',
        border: `1px solid ${props.borderColor || 'transparent'}`, // The element's own border
        margin: props.margin ?? '0',
        fontSize: props.fontSize || '16px',
        borderRadius: props.borderRadius || '4px',
        cursor: 'pointer',
        width: props.width || undefined,
        height: props.height || undefined,

        // --- SELECTION INDICATOR ---
        outline: isSelected ? '2px solid #3b82f6' : 'none', // A vibrant blue outline

    } as const;

    const handleClick = (e: MouseEvent) => {
        e.stopPropagation();
        if (isEditorMode) e.preventDefault();
        onSelect?.(id);
    };

    if (props.href) {
        return (
            <a
                href={props.href}
                target={props.target ?? '_self'}
                rel={props.target === '_blank' ? 'noopener noreferrer' : props.rel}
                style={{ ...style, display: 'inline-block', textDecoration: 'none' }}
                onClick={handleClick}
            >
                {props.text || 'Button'}
            </a>
        );
    }

    return (
        <button style={style} onClick={handleClick} formAction={props.formAction} formMethod={props.formMethod}>
            {props.text || 'Button'}
        </button>
    );
};

export default ButtonElement;
