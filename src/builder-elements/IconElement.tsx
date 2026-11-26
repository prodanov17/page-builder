import { type FC, type MouseEvent } from 'react';
import type { BuilderElementProps } from '@/types/builder';
import { iconRegistry, type IconName } from '@/config/iconRegistry';

const IconElement: FC<BuilderElementProps> = ({ id, props, onSelect, isSelected }) => {
    const requestedName = props.name as IconName | undefined;
    const IconComp = requestedName && iconRegistry[requestedName]
        ? iconRegistry[requestedName]
        : iconRegistry.Square;
    const color = props.color || '#111827';
    const size = props.size || 24;
    const style = {
        margin: props.margin ?? '0',
        padding: props.padding ?? '0',
        display: 'inline-flex',
        border: `2px solid ${isSelected ? 'red' : 'transparent'}`,
        borderRadius: 8,
        cursor: 'pointer',
    } as const;
    const handleClick = (e: MouseEvent) => {
        e.stopPropagation();
        onSelect?.(id);
    };
    return (
        <div style={style} onClick={handleClick}>
            <IconComp color={color} size={size} strokeWidth={props.strokeWidth} />
        </div>
    );
};

export default IconElement;

