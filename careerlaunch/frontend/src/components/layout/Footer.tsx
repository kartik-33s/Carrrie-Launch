import {Rocket} from 'lucide-react';
import {useCareerLaunchConfig} from '../../hooks/useCareerLaunchConfig';
import type {PageRoute} from '../../types/navigation';

interface FooterProps {
  onNavigate: (route: PageRoute) => void;
}

export function Footer({onNavigate}: FooterProps) {
  const {support_email} = useCareerLaunchConfig();

  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <div className="inline-flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-blue-600 to-purple-600 text-white">
                <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="font-display text-base font-bold text-slate-900">
                CareerLaunch
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              An internship discovery platform designed to help college students evaluate roles
              clearly by skill stack, duration, and work format.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-10 text-sm sm:grid-cols-3">
            <div>
              <p className="font-display font-semibold text-slate-900">Platform</p>
              <ul className="mt-3 space-y-2 text-slate-600">
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({name: 'home'})}
                    className="hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    Home
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({name: 'internships'})}
                    className="hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    Internships
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({name: 'register'})}
                    className="hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    Student Registration
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <p className="font-display font-semibold text-slate-900">Operations</p>
              <ul className="mt-3 space-y-2 text-slate-600">
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({name: 'admin'})}
                    className="hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    Admin Dashboard
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate({name: 'analytics'})}
                    className="hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    Experiment Analytics
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <p className="font-display font-semibold text-slate-900">Support</p>
              <ul className="mt-3 space-y-2 text-slate-600">
                <li>
                  <a
                    href={`mailto:${support_email}`}
                    className="hover:text-blue-700 transition-colors break-all"
                  >
                    {support_email}
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>CareerLaunch · Student Internship Discovery Platform</span>
          <span>Frontend preview using sample data</span>
        </div>
      </div>
    </footer>
  );
}
