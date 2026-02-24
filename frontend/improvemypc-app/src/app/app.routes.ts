import { Routes } from '@angular/router';

import { HomeComponent } from './pages/home.component/home.component';
import { PcBuilderComponent } from './pages/pc-builder.component/pc-builder.component';

export const routes: Routes = [
  {
    path: '',
    component: HomeComponent,
  },
  {
    path: 'builder',
    component: PcBuilderComponent,
  },
];
