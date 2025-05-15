import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/auth_navigation_data_model.dart';
import 'package:security_saas/src/presentation/presentation.dart';

class AppRoutes with ChangeNotifier {
  AppRoutes({required this.navigatorKey, bool userAuthorized = false})
    : _userAuthorized = userAuthorized,
      _hasForceUpdate = false,
      _isUnderMaintenance = false;

  final GlobalKey<NavigatorState> navigatorKey;
  bool _userAuthorized;

  set userAuthorized(bool value) {
    _userAuthorized = value;
    notifyListeners();
  }

  bool _hasForceUpdate;

  set hasForceUpdate(bool value) {
    _hasForceUpdate = value;
    notifyListeners();
  }

  bool _isUnderMaintenance;

  set isUnderMaintenance(bool value) {
    _isUnderMaintenance = value;
    notifyListeners();
  }

  RouterConfig<Object> get routerConfig => _goRouter;

  FutureOr<String?> _checkAuthRedirect(BuildContext context, GoRouterState state) {
    if (_userAuthorized) return '/';
    return null;
  }

  String? _checkUserAuthorized(BuildContext context, GoRouterState state) {
    if (_userAuthorized) return null;
    return '/auth';
  }

  late final GoRouter _goRouter = GoRouter(
    navigatorKey: navigatorKey,
    debugLogDiagnostics: true,
    refreshListenable: this,
    redirect: (context, state) {
      if (_hasForceUpdate) return '/force-update';
      if (_isUnderMaintenance) return '/maintenance';
      return null;
    },
    initialLocation: '/',
    routes: [
      GoRoute(
        path: '/',
        builder: (context, state) => const SplashScreen(),
        routes: [
          GoRoute(
            path: 'intro',
            builder: (context, state) => const IntroView(),
            redirect: (context, state) {
              bool showIntro = RepositoryProvider.of<CommonRepository>(context).shouldShowIntro();
              bool showAuth = RepositoryProvider.of<CommonRepository>(context).shouldShowAuth();
              if (showIntro) {
                return null;
              } else if (showAuth) {
                return '/login';
              } else {
                return '/main_view';
              }
            },
          ),
          GoRoute(
            path: 'login',
            builder: (context, state) => const LoginScreen(),
            routes: [
              GoRoute(
                path: 'forgot-password',
                builder: (context, state) => const ForgotPasswordScreen(),
                routes: [
                  GoRoute(
                    path: 'verify-otp',
                    builder: (context, state) {
                      AuthNavigationDataModel? data;
                      if (state.extra is AuthNavigationDataModel?) {
                        data = state.extra as AuthNavigationDataModel?;
                      }
                      return OtpVerificationScreen(
                        data: AuthNavigationDataModel(
                          emailMobileInput: data?.emailMobileInput ?? '',
                          resetByMobile: data?.resetByMobile ?? false,
                        ),
                      );
                    },
                  ),
                  GoRoute(
                    path: 'reset-password',
                    builder: (context, state) {
                      return ResetPasswordScreen(token: state.uri.queryParameters['token'] ?? '');
                    },
                  ),
                ],
              ),
            ],
          ),
          GoRoute(
            path: 'main_view',
            builder: (context, state) => const MainView(),
            routes: [
              GoRoute(
                path: 'home_view',
                builder: (context, state) => const HomeView(),
                routes: [
                  GoRoute(path: 'attendance_info_view', builder: (context, state) => const AttendanceInfoView()),
                  GoRoute(
                    path: 'profile_view',
                    builder: (context, state) => const ProfileView(),
                    routes: [
                      GoRoute(
                        path: 'mark_or_note',
                        builder: (context, state) => const MarkOrNoteView(),
                        routes: [
                          GoRoute(
                            path: 'add_mark_or_note',
                            builder: (context, state) {
                              AddMarkOrNoteArgs? data;
                              if (state.extra is AddMarkOrNoteArgs?) {
                                data = state.extra as AddMarkOrNoteArgs?;
                              }
                              return AddMarkOrNoteView(
                                args: AddMarkOrNoteArgs(
                                  moduleType: data?.moduleType,
                                  description: data?.description,
                                  date: data?.date,
                                  title: data?.title,
                                ),
                              );
                            },
                          ),
                        ],
                      ),
                      GoRoute(path: 'shift', builder: (context, state) => const ShiftScreen()),
                      GoRoute(
                        path: 'edit_profile',
                        builder: (context, state) => const EditProfileView(),
                        routes: [
                          GoRoute(
                            path: 'add_mobile_email',
                            builder: (context, state) => const AddMobileEmailView(),
                            routes: [
                              GoRoute(
                                path: 'verify-otp',
                                builder: (context, state) {
                                  AuthNavigationDataModel? data;
                                  if (state.extra is AuthNavigationDataModel?) {
                                    data = state.extra as AuthNavigationDataModel?;
                                  }
                                  return OtpVerificationScreen(
                                    data: AuthNavigationDataModel(
                                      emailMobileInput: data?.emailMobileInput ?? '',
                                      resetByMobile: data?.resetByMobile ?? false,
                                      isFromEditProfile: true,
                                    ),
                                  );
                                },
                              ),
                            ],
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'visitor_log',
                        builder: (context, state) => const VisitorListScreen(),
                        routes: [
                          GoRoute(path: 'visitor_entry', builder: (context, state) => const VisitorEntryScreen()),
                        ],
                      ),
                      GoRoute(path: 'payroll', builder: (context, state) => const PayrollScreen(), routes: []),
                      GoRoute(path: 'leave', builder: (context, state) => const LeaveScreen()),
                    ],
                  ),
                ],
              ),
              GoRoute(path: 'tasks_view', builder: (context, state) => const TasksView()),
              GoRoute(path: 'notifications_view', builder: (context, state) => const NotificationListScreen()),
              GoRoute(
                path: 'setting_view',
                builder: (context, state) => const SettingsScreen(),
                routes: [GoRoute(path: 'language', builder: (context, state) => const LanguageScreen())],
              ),
            ],
          ),
        ],
      ),
    ],
  );
}
