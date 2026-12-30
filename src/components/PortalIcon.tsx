import {
  Activity,
  Building2,
  Shield,
  Sliders,
  Tv,
  UserCheck,
  Users,
  Video,
  Wifi,
  Wrench,
} from 'lucide-react';
import type { PortalDefinition } from '../constants/portals';

interface PortalIconProps {
  iconKey: PortalDefinition['iconKey'];
  className?: string;
}

export function PortalIcon({ iconKey, className = 'w-5 h-5' }: PortalIconProps) {
  switch (iconKey) {
    case 'wifi':
      return <Wifi className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'activity':
      return <Activity className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    case 'building':
      return <Building2 className={className} />;
    case 'sliders':
      return <Sliders className={className} />;
    case 'tv':
      return <Tv className={className} />;
    case 'video':
      return <Video className={className} />;
    case 'usercheck':
      return <UserCheck className={className} />;
    case 'shield':
    default:
      return <Shield className={className} />;
  }
}
