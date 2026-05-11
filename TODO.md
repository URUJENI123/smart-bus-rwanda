# TODO - Move SQL queries into repositories

- [ ] Create `backend/src/repositories/` directory
- [ ] Add repositories: `auth.repository.js`, `admin.repository.js`, `bus.repository.js`, `route.repository.js`, `location.repository.js`
- [ ] Refactor each service (`authService`, `adminService`, `busService`, `routeService`, `locationService`) to remove all `query(...)` usage
- [ ] Update services to call repository methods and keep business logic in services
- [ ] Verify no `query(` usage remains inside `backend/src/services/*.js`
- [ ] Run backend startup (or at least `node` require checks) to ensure no broken imports

