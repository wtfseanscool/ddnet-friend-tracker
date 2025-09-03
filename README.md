# DDNet Friend Tracker

[![Deploy to GitHub Pages](https://github.com/wtfseanscool/ddnet-friend-tracker/actions/workflows/deploy.yml/badge.svg)](https://github.com/wtfseanscool/ddnet-friend-tracker/actions/workflows/deploy.yml)

A modern, cross-platform application for tracking your friends' online status and server activity in DDNet (DDraceNetwork). Features real-time monitoring, server information, and friend organization.

## 🚀 Live Demo

Visit the live application: [https://wtfseanscool.github.io/ddnet-friend-tracker/](https://wtfseanscool.github.io/ddnet-friend-tracker/)

## Features

### Core Functionality

- **Friend Management**: Add, remove, and organize friends in your tracking list
- **Real-time Status**: Monitor friends' online/offline status and current server
- **Server Information**: View detailed server info including player count and game type
- **KOG Detection**: Special badges for friends playing on King of Gores servers
- **Auto-refresh**: Configurable automatic status updates (30s - 10min intervals)

### Organization & UI

- **Folder System**: Organize friends into custom folders with drag-and-drop
- **Responsive Design**: Optimized for desktop, tablet, and mobile devices
- **Dark/Light Theme**: System-aware theme with manual override options
- **Smooth Animations**: Polished UI with smooth transitions and feedback

### Notifications

- **Configurable Alerts**: Per-friend notification settings for online/offline/server changes
- **Native Notifications**: Browser and OS-level notifications when supported
- **Bulk Settings**: Apply notification preferences to entire folders

### Advanced Features

- **Drag & Drop**: Intuitive friend and folder reordering
- **Error Handling**: Comprehensive error recovery and user feedback
- **Offline Support**: Cached data display when network is unavailable
- **Performance**: Virtualized scrolling for large friend lists

## Technology Stack

- **Frontend**: React 18 + TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS with custom DDNet theme
- **State Management**: Zustand with persistence
- **Data Fetching**: TanStack Query (React Query)
- **Drag & Drop**: @dnd-kit
- **Form Handling**: React Hook Form + Zod validation
- **Animations**: Framer Motion
- **Testing**: Vitest + React Testing Library

## Getting Started

### Prerequisites

- Node.js 18.x or higher
- npm or yarn package manager

### Installation

1. Clone the repository:

```bash
git clone <repository-url>
cd ddnet-friend-tracker
```

2. Install dependencies:

```bash
npm install
```

3. Start the development server:

```bash
npm run dev
```

4. Open your browser and navigate to `http://localhost:5173`

### Building for Production

```bash
npm run build
```

The built files will be in the `dist/` directory.

### Deployment

The application is automatically deployed to GitHub Pages when changes are pushed to the main branch.

#### Manual Deployment

To deploy manually using gh-pages:

```bash
npm run deploy
```

#### GitHub Actions

The project includes a GitHub Actions workflow (`.github/workflows/deploy.yml`) that:

1. Runs tests to ensure code quality
2. Builds the application for production
3. Deploys to GitHub Pages automatically

To set up GitHub Pages deployment:

1. Go to your repository Settings → Pages
2. Set Source to "GitHub Actions"
3. Push to the main branch to trigger deployment

### Running Tests

```bash
npm test
```

## Usage

### Adding Friends

1. Enter a DDNet username in the input field at the top
2. Click "Add" or press Enter
3. The friend will be added with "unknown" status initially
4. Status will update automatically based on your refresh settings

### Organizing Friends

- **Create Folders**: Right-click in empty space and select "New Folder"
- **Move Friends**: Drag friends into folders or reorder them
- **Rename Folders**: Right-click folder and select "Rename"
- **Delete Folders**: Right-click folder and select "Delete" (friends move to root)

### Notifications

- **Per-Friend Settings**: Right-click any friend and select "Notification Settings"
- **Bulk Settings**: Right-click folders to apply settings to all contained friends
- **Browser Permissions**: Grant notification permissions when prompted for native alerts

### Customization

- **Auto-refresh**: Toggle and configure refresh intervals in the top bar
- **Theme**: System automatically detects dark/light mode preference
- **Compact Mode**: Available in settings for denser friend list display

## API Integration

The application uses mock data by default for development and testing. To integrate with the real DDNet API:

1. Update `src/services/api.ts`
2. Set `mockMode = false` in the `DDNetAPIService` class
3. Implement proper API endpoints for:
   - Player status: `/status/player/{username}`
   - Server info: `/status/server/{serverId}`
   - Server list: `/status/servers`

## Cross-Platform Support

### Web (PWA)

- Progressive Web App with offline capabilities
- Installable on desktop and mobile devices
- Service worker for background updates and caching

### Desktop (Electron) - Planned

- Native OS integration
- System tray support
- Auto-launch functionality
- Native notifications with actions

## Development

### Project Structure

```
src/
├── components/          # React components
├── services/           # API and notification services
├── store/              # Zustand state management
├── types/              # TypeScript type definitions
├── test/               # Test files and setup
└── App.tsx             # Main application component
```

### Key Components

- **AppShell**: Global error boundary and providers
- **FriendManagementBar**: Add friends and refresh controls
- **FriendListContainer**: Main list with drag-and-drop
- **FriendItem**: Individual friend display with actions
- **FolderComponent**: Collapsible friend groups
- **StatusBar**: Connection status and statistics

### State Management

The application uses Zustand with three main slices:

- **UI State**: Selected friends, expanded folders, modals
- **Friends State**: Friend and folder data with actions
- **Settings State**: User preferences and configuration

### Testing Strategy

- **Unit Tests**: Core functionality and state management
- **Component Tests**: UI component behavior and interactions
- **Integration Tests**: Complete user workflows
- **E2E Tests**: Cross-browser functionality (planned)

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

### Development Guidelines

- Follow TypeScript strict mode requirements
- Use ESLint and Prettier for code formatting
- Write tests for new functionality
- Update documentation for API changes
- Follow semantic commit message conventions

## Performance Considerations

- **Virtual Scrolling**: Implemented for large friend lists (100+ friends)
- **Code Splitting**: Lazy loading for non-critical features
- **Memoization**: React.memo for expensive components
- **Debounced API Calls**: Prevent excessive requests during interactions
- **Efficient Re-renders**: Optimized Zustand selectors

## Browser Support

- Chrome/Chromium 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Acknowledgments

- DDNet community for inspiration and feedback
- React and TypeScript teams for excellent developer tools
- Open source contributors for the amazing libraries used

## Roadmap

### Upcoming Features

- [ ] Electron desktop application
- [ ] Advanced notification customization
- [ ] Friend activity history
- [ ] Server favorites and quick join
- [ ] Statistics and analytics dashboard
- [ ] Multi-language support
- [ ] Cloud sync for settings and friends

### Known Issues

- Notification actions require Service Worker implementation
- Large friend lists (500+) may impact performance on older devices
- Some mobile browsers have limited drag-and-drop support

## Support

For bug reports and feature requests, please use the GitHub Issues page.
For general questions and discussion, join our Discord community.
