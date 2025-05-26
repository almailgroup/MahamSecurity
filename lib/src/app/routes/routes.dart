import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/auth_navigation_data_model.dart';
import 'package:security_saas/src/data/model/guard_response_data.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';

extension BuildContextExtension on BuildContext {
  String get currentPath => GoRouterState.of(this).uri.path;
}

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

  late final GoRouter _goRouter = GoRouter(
    navigatorKey: navigatorKey,
    debugLogDiagnostics: true,
    refreshListenable: this,
    redirect: (context, state) {
      if (_hasForceUpdate) return '/force-update';
      if (_isUnderMaintenance) return '/maintenance';
      // if (!_userAuthorized) return '/login';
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
                          type: data?.type ?? 0,
                          verifyType: data?.verifyType ?? 0,
                          token: data?.token ?? '',
                        ),
                      );
                    },
                  ),
                  GoRoute(
                    path: 'reset-password',
                    builder: (context, state) {
                      AuthNavigationDataModel? data;
                      if (state.extra is AuthNavigationDataModel?) {
                        data = state.extra as AuthNavigationDataModel?;
                      }
                      return ResetPasswordScreen(
                        data: AuthNavigationDataModel(type: data?.type ?? 0, token: data?.token ?? ''),
                      );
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
              GoRoute(path: 'sos-screen', builder: (context, state) => const SosScreen()),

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

              ///visitor-logs
              GoRoute(
                path: 'visitor-log',
                builder: (context, state) => const VisitorListScreen(),
                routes: [GoRoute(path: 'visitor-entry', builder: (context, state) => const VisitorEntryScreen())],
              ),

              /// profile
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
                  GoRoute(path: 'sos-screen', builder: (context, state) => const SosScreen()),

                  ///instruction screen
                  GoRoute(path: 'instruction', builder: (context, state) => const InstructionScreen()),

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

                  ///Create Shifting
                  GoRoute(path: 'create-shift', builder: (context, state) => const CreateShiftingScreen()),

                  ///Assign Guard
                  GoRoute(path: 'assign-guard', builder: (context, state) => const AssignGuardView()),

                  ///add guard screen
                  GoRoute(
                    path: 'guard-list',
                    builder: (context, state) => const GuardListScreen(),
                    routes: [
                      GoRoute(
                        path: 'guard-entry',
                        builder: (context, state) {
                          GuardResponseData? data;
                          if (state.extra is GuardResponseData?) {
                            data = state.extra as GuardResponseData?;
                          }
                          return GuardEntryScreen(args: data);
                        },
                        routes: [GoRoute(path: 'location-view', builder: (context, state) => const LocationView())],
                      ),
                    ],
                  ),

                  ///createSiteList screen
                  GoRoute(
                    path: 'create-site-list',
                    builder: (context, state) => const CreateSiteListView(),
                    routes: [
                      GoRoute(
                        path: 'add-site',
                        builder: (context, state) {
                          AddSiteArgs? data;
                          if (state.extra is AddSiteArgs?) {
                            data = state.extra as AddSiteArgs?;
                          }
                          return AddSiteView(
                            args: AddSiteArgs(
                              mobile: data?.mobile ?? '',
                              moduleType: data?.moduleType,
                              name: data?.name,
                              country: data?.country,
                              street: data?.street,
                              address: data?.address,
                              coordinates: data?.coordinates,
                              state: data?.state,
                              city: data?.city,
                              countryId: data?.countryId,
                              zipcode: data?.zipcode,
                              email: data?.email,
                              password: data?.password,
                              siteId: data?.siteId,
                              mobileCode: data?.mobileCode,
                              stateId: data?.stateId,
                              cityId: data?.cityId,
                            ),
                          );
                        },
                      ),
                    ],
                  ),
                ],
              ),

              ///attendance-info screen
              GoRoute(
                path: 'attendance-info',
                builder: (context, state) => const AttendanceInfoView(),
                routes: [
                  GoRoute(
                    path: 'attendance',
                    builder: (context, state) => const AttendanceView(),
                    routes: [
                      GoRoute(path: 'location-provider', builder: (context, state) => const LocationProviderView()),
                    ],
                  ),
                ],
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
