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
                return '/home';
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
            path: 'home',
            builder: (context, state) => const MainView(),
            routes: [
              ///sos-screen
              GoRoute(path: 'sos_screen', builder: (context, state) => const SosScreen()),

              ///apply-leave
              GoRoute(path: 'apply_leave', builder: (context, state) => const ApplyLeaveScreen()),

              ///visitor-logs
              GoRoute(
                path: 'visitor-log',
                builder: (context, state) => const VisitorListScreen(),
                routes: [GoRoute(path: 'visitor-entry', builder: (context, state) => const VisitorEntryScreen())],
              ),
              GoRoute(
                path: 'profile',
                builder: (context, state) => const ProfileView(),
                routes: [
                  ///edit-profile screen
                  GoRoute(
                    path: 'edit-profile',
                    builder: (context, state) => const EditProfileView(),
                    routes: [
                      GoRoute(
                        path: 'add-mobile-email',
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

                  ///attendance view
                  GoRoute(
                    path: 'attendance',
                    builder: (context, state) => const AttendanceView(),
                    routes: [
                      GoRoute(path: 'location-provider', builder: (context, state) => const LocationProviderView()),
                    ],
                  ),

                  ///leave screen
                  GoRoute(
                    path: 'leave',
                    builder: (context, state) => const LeaveScreen(),
                    routes: [
                      GoRoute(path: 'apply-leave', builder: (context, state) => const ApplyLeaveScreen()),
                      GoRoute(
                        path: 'leave-balance',
                        builder: (context, state) => const LeaveBalanceScreen(),
                        routes: [GoRoute(path: 'apply-leave', builder: (context, state) => const ApplyLeaveScreen())],
                      ),
                    ],
                  ),

                  ///visitor-log screen
                  GoRoute(
                    path: 'visitor-log',
                    builder: (context, state) => const VisitorListScreen(),
                    routes: [GoRoute(path: 'visitor-entry', builder: (context, state) => const VisitorEntryScreen())],
                  ),

                  ///sos screen
                  GoRoute(path: 'sos_screen', builder: (context, state) => const SosScreen()),

                  ///instruction screen
                  GoRoute(path: 'instruction', builder: (context, state) => const InstructionScreen()),

                  ///
                  ///payroll screen
                  GoRoute(
                    path: 'payroll',
                    builder: (context, state) => const PayrollScreen(),
                    routes: [
                      GoRoute(
                        path: 'payroll-history',
                        builder: (context, state) => const PayrollHistoryView(),
                        routes: [],
                      ),
                    ],
                  ),

                  ///mark-or-note screen
                  GoRoute(
                    path: 'mark-or-note',
                    builder: (context, state) => const MarkOrNoteView(),
                    routes: [
                      GoRoute(
                        path: 'add-mark-or-note',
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

                  ///shift screen
                  GoRoute(path: 'shift', builder: (context, state) => const ShiftScreen()),
                ],
              ),

              ///attendance-info screen
              GoRoute(
                path: 'attendance-info',
                builder: (context, state) => const AttendanceInfoView(),
                routes: [GoRoute(path: 'attendance', builder: (context, state) => const AttendanceView())],
              ),

              ///language screen
              GoRoute(path: 'language', builder: (context, state) => const LanguageScreen()),
            ],
          ),
        ],
      ),
    ],
  );
}
