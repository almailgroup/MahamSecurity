import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/auth_navigation_data_model.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/data/services/network/request/leave_policy_request.dart';
import 'package:security_saas/src/data/services/network/request/legal_data_request.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/data/services/network/response/holiday_response.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/data/services/network/response/supervisor_response_data.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/ui/attendance/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/common/location_provider/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_bloc.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/bank_bonus_overtime/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/review_all_employees/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/create_pay_slip/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/add_instruction/add_instruction_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/add_instruction/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/leave_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payslips/payslips_details/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/add_role/add_role_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/role_list_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/qr_attendance/qr_scan_view.dart';
import 'package:security_saas/src/presentation/ui/qr_attendance/selfie_verification_view.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/create_ticket/create_ticket_view.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/ticket_conversation_view.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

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
              ///notification-screen
              GoRoute(
                path: 'notification-screen',
                builder: (context, state) => const NotificationListScreen(),
                routes: [
                  ///leave screen
                  GoRoute(
                    path: 'leave',
                    builder: (context, state) => const LeaveView(),
                    routes: [
                      GoRoute(
                        path: 'apply-leave',
                        builder: (context, state) {
                          LeaveResponseData? data;
                          if (state.extra is LeaveResponseData?) {
                            data = state.extra as LeaveResponseData?;
                          }
                          return ApplyLeaveScreen(args: data);
                        },
                        routes: [
                          GoRoute(
                            path: 'common-list',
                            builder: (context, state) {
                              CommonListArgs? data;
                              if (state.extra is CommonListArgs?) {
                                data = state.extra as CommonListArgs?;
                              }
                              return CommonListScreen(args: data);
                            },
                          ),
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'leave-balance',
                        builder: (context, state) => const LeaveBalanceScreen(),
                        routes: [
                          GoRoute(
                            path: 'apply-leave',
                            builder: (context, state) {
                              LeaveResponseData? data;
                              if (state.extra is LeaveResponseData?) {
                                data = state.extra as LeaveResponseData?;
                              }
                              return ApplyLeaveScreen(args: data);
                            },
                            routes: [
                              GoRoute(
                                path: 'common-list',
                                builder: (context, state) {
                                  CommonListArgs? data;
                                  if (state.extra is CommonListArgs?) {
                                    data = state.extra as CommonListArgs?;
                                  }
                                  return CommonListScreen(args: data);
                                },
                              ),
                              GoRoute(
                                path: 'document-view',
                                builder: (context, state) {
                                  String? filePath;
                                  if (state.extra is String) {
                                    filePath = state.extra as String;
                                  }
                                  return DocumentView(filePath: filePath ?? '');
                                },
                              ),
                            ],
                          ),
                          GoRoute(
                            path: 'leave-details',
                            builder: (context, state) {
                              String? leaveId;
                              if (state.extra is String) {
                                leaveId = state.extra as String;
                              }
                              return LeaveDetailsScreen(leaveId: leaveId ?? '');
                            },
                            routes: [
                              GoRoute(
                                path: 'document-view',
                                builder: (context, state) {
                                  String? filePath;
                                  if (state.extra is String) {
                                    filePath = state.extra as String;
                                  }
                                  return DocumentView(filePath: filePath ?? '');
                                },
                              ),
                            ],
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'leave-details',
                        builder: (context, state) {
                          String? leaveId;
                          if (state.extra is String) {
                            leaveId = state.extra as String;
                          }
                          return LeaveDetailsScreen(leaveId: leaveId ?? '');
                        },
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                        ],
                      ),
                    ],
                  ),

                  ///task
                  GoRoute(
                    path: 'task-list',
                    builder: (context, state) => const TaskListScreen(),
                    routes: [
                      GoRoute(
                        path: 'task-details',
                        builder: (context, state) {
                          TaskDetailsArgs? args;
                          if (state.extra is TaskDetailsArgs) {
                            args = state.extra as TaskDetailsArgs;
                          }
                          return TaskDetailsView(args: args);
                        },
                      ),
                      GoRoute(
                        path: 'add-task',
                        builder: (context, state) {
                          TaskResponseData? data;
                          if (state.extra is TaskResponseData?) {
                            data = state.extra as TaskResponseData?;
                          }
                          return AddTaskView(args: data);
                        },
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                          GoRoute(
                            path: 'common-list',
                            builder: (context, state) {
                              CommonListArgs? data;
                              if (state.extra is CommonListArgs?) {
                                data = state.extra as CommonListArgs?;
                              }
                              return CommonListScreen(args: data);
                            },
                          ),
                        ],
                      ),
                    ],
                  ),

                  GoRoute(
                    path: 'shift-list',
                    builder: (context, state) => const ShiftScreen(args: ShiftArgument(isShowLeading: true)),
                    routes: [
                      ///shift-details-screen
                      GoRoute(
                        path: 'shift-details',
                        builder: (context, state) {
                          GuardShiftData? data;
                          if (state.extra is GuardShiftData?) {
                            data = state.extra as GuardShiftData?;
                          }
                          return ShiftDetailsView(data: data);
                        },
                      ),
                    ],
                  ),

                  GoRoute(
                    path: 'assign-task-list',
                    builder: (context, state) => const TasksView(args: TasksLogsArgument(isShowLeading: true)),
                    routes: [
                      ///attach notes documents
                      GoRoute(
                        path: 'notes-documents',
                        builder: (context, state) {
                          AttachDocumentArgs? data;
                          if (state.extra is AttachDocumentArgs?) {
                            data = state.extra as AttachDocumentArgs?;
                          }
                          return AttachNotesDocumentsView(args: data);
                        },
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                        ],
                      ),
                    ],
                  ),

                  ///support ticket
                  GoRoute(
                    path: 'ticket-list',
                    builder: (context, state) => const TicketListView(),
                    routes: [
                      GoRoute(
                        path: 'create-ticket',
                        builder: (context, state) {
                          return const CreateTicketView();
                        },
                      ),
                      GoRoute(
                        path: 'ticket-conversation',
                        builder: (context, state) {
                          TicketConversationArgument? data;
                          if (state.extra is TicketConversationArgument?) {
                            data = state.extra as TicketConversationArgument?;
                          }
                          return TicketConversationView(args: data);
                        },
                      ),
                    ],
                  ),

                  ///complaints
                  GoRoute(
                    path: 'complaint',
                    builder: (context, state) => const ComplaintListScreen(),
                    routes: [
                      GoRoute(
                        path: 'add-complaint',
                        builder: (context, state) {
                          ComplaintResponseData? data;
                          if (state.extra is ComplaintResponseData?) {
                            data = state.extra as ComplaintResponseData?;
                          }
                          return AddComplaintView(args: data);
                        },
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'update-complaint',
                        builder: (context, state) {
                          ComplaintResponseData? data;
                          if (state.extra is ComplaintResponseData) {
                            data = state.extra as ComplaintResponseData;
                          }
                          return UpdateComplaintView(args: data ?? const ComplaintResponseData());
                        },
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'complaint-details',
                        builder: (context, state) {
                          ComplaintResponseData? data;
                          if (state.extra is ComplaintResponseData) {
                            data = state.extra as ComplaintResponseData;
                          }
                          return ComplaintDetailsView(args: data ?? const ComplaintResponseData());
                        },
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                          GoRoute(
                            path: 'update-complaint',
                            builder: (context, state) {
                              ComplaintResponseData? data;
                              if (state.extra is ComplaintResponseData) {
                                data = state.extra as ComplaintResponseData;
                              }
                              return UpdateComplaintView(args: data ?? const ComplaintResponseData());
                            },
                            routes: [
                              GoRoute(
                                path: 'document-view',
                                builder: (context, state) {
                                  String? filePath;
                                  if (state.extra is String) {
                                    filePath = state.extra as String;
                                  }
                                  return DocumentView(filePath: filePath ?? '');
                                },
                              ),
                            ],
                          ),
                          GoRoute(
                            path: 'add-complaint',
                            builder: (context, state) {
                              ComplaintResponseData? data;
                              if (state.extra is ComplaintResponseData?) {
                                data = state.extra as ComplaintResponseData?;
                              }
                              return AddComplaintView(args: data);
                            },
                            routes: [
                              GoRoute(
                                path: 'document-view',
                                builder: (context, state) {
                                  String? filePath;
                                  if (state.extra is String) {
                                    filePath = state.extra as String;
                                  }
                                  return DocumentView(filePath: filePath ?? '');
                                },
                              ),
                            ],
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'document-view',
                        builder: (context, state) {
                          String? filePath;
                          if (state.extra is String) {
                            filePath = state.extra as String;
                          }
                          return DocumentView(filePath: filePath ?? '');
                        },
                      ),
                    ],
                  ),

                  ///selfie verification
                  GoRoute(
                    path: 'selfie-verification',
                    builder: (context, state) {
                      return BlocProvider(
                        create: (context) {
                          final homeBloc = HomeBloc(
                            guardRepository: RepositoryProvider.of(context),
                            userRepository: RepositoryProvider.of(context),
                            commonRepository: RepositoryProvider.of(context),
                            loadingHandler: LoadingDialogHandler(context: context),
                            localStorageService: DependencyHelper.instance.get(),
                          );
                          homeBloc.add(GuardAttendanceEvent());
                          homeBloc.add(const RunningSchedule());
                          return homeBloc;
                        },
                        child: const SelfieVerificationView(),
                      );
                    },
                  ),
                ],
              ),

              ///shift-details-screen
              GoRoute(
                path: 'shift-details',
                builder: (context, state) {
                  GuardShiftData? data;
                  if (state.extra is GuardShiftData?) {
                    data = state.extra as GuardShiftData?;
                  }
                  return ShiftDetailsView(data: data);
                },
              ),

              ///sos-screen
              GoRoute(path: 'sos-screen', builder: (context, state) => const SosScreen()),

              ///qr-scan screen (guard QR attendance)
              GoRoute(
                path: 'qr-scan',
                builder: (context, state) {
                  final bloc = state.extra as HomeBloc;
                  return BlocProvider.value(value: bloc, child: const QrScanView());
                },
              ),
              GoRoute(
                path: 'selfie-verification',
                builder: (context, state) {
                  final bloc = state.extra;
                  if (bloc is HomeBloc) {
                    return BlocProvider.value(value: bloc, child: const SelfieVerificationView());
                  }
                  return BlocProvider(
                    create: (context) {
                      final homeBloc = HomeBloc(
                        guardRepository: RepositoryProvider.of(context),
                        userRepository: RepositoryProvider.of(context),
                        commonRepository: RepositoryProvider.of(context),
                        loadingHandler: LoadingDialogHandler(context: context),
                        localStorageService: DependencyHelper.instance.get(),
                      );
                      homeBloc.add(GuardAttendanceEvent());
                      homeBloc.add(const RunningSchedule());
                      return homeBloc;
                    },
                    child: const SelfieVerificationView(),
                  );
                },
              ),

              ///leave screen
              GoRoute(
                path: 'leave',
                builder: (context, state) => const LeaveView(),
                routes: [
                  GoRoute(
                    path: 'apply-leave',
                    builder: (context, state) {
                      LeaveResponseData? data;
                      if (state.extra is LeaveResponseData?) {
                        data = state.extra as LeaveResponseData?;
                      }
                      return ApplyLeaveScreen(args: data);
                    },
                    routes: [
                      GoRoute(
                        path: 'common-list',
                        builder: (context, state) {
                          CommonListArgs? data;
                          if (state.extra is CommonListArgs?) {
                            data = state.extra as CommonListArgs?;
                          }
                          return CommonListScreen(args: data);
                        },
                      ),
                      GoRoute(
                        path: 'document-view',
                        builder: (context, state) {
                          String? filePath;
                          if (state.extra is String) {
                            filePath = state.extra as String;
                          }
                          return DocumentView(filePath: filePath ?? '');
                        },
                      ),
                    ],
                  ),
                  GoRoute(
                    path: 'leave-balance',
                    builder: (context, state) => const LeaveBalanceScreen(),
                    routes: [
                      GoRoute(
                        path: 'apply-leave',
                        builder: (context, state) {
                          LeaveResponseData? data;
                          if (state.extra is LeaveResponseData?) {
                            data = state.extra as LeaveResponseData?;
                          }
                          return ApplyLeaveScreen(args: data);
                        },
                        routes: [
                          GoRoute(
                            path: 'common-list',
                            builder: (context, state) {
                              CommonListArgs? data;
                              if (state.extra is CommonListArgs?) {
                                data = state.extra as CommonListArgs?;
                              }
                              return CommonListScreen(args: data);
                            },
                          ),
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'leave-details',
                        builder: (context, state) {
                          String? leaveId;
                          if (state.extra is String) {
                            leaveId = state.extra as String;
                          }
                          return LeaveDetailsScreen(leaveId: leaveId ?? '');
                        },
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                        ],
                      ),
                    ],
                  ),
                  GoRoute(
                    path: 'leave-details',
                    builder: (context, state) {
                      String? leaveId;
                      if (state.extra is String) {
                        leaveId = state.extra as String;
                      }
                      return LeaveDetailsScreen(leaveId: leaveId ?? '');
                    },
                    routes: [
                      GoRoute(
                        path: 'document-view',
                        builder: (context, state) {
                          String? filePath;
                          if (state.extra is String) {
                            filePath = state.extra as String;
                          }
                          return DocumentView(filePath: filePath ?? '');
                        },
                      ),
                    ],
                  ),
                ],
              ),

              ///visitor-logs
              GoRoute(
                path: 'visitor-log',
                builder: (context, state) => const VisitorLogView(),
                routes: [
                  GoRoute(
                    path: 'visitor-entry',
                    builder: (context, state) {
                      AddVisitorArgs? data;
                      if (state.extra is AddVisitorArgs?) {
                        data = state.extra as AddVisitorArgs?;
                      }
                      return VisitorEntryScreen(data: data);
                    },
                    routes: [
                      GoRoute(
                        path: 'common-list',
                        builder: (context, state) {
                          CommonListArgs? data;
                          if (state.extra is CommonListArgs?) {
                            data = state.extra as CommonListArgs?;
                          }
                          return CommonListScreen(args: data);
                        },
                      ),
                    ],
                  ),
                ],
              ),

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
                    routes: [
                      GoRoute(
                        path: 'document-view',
                        builder: (context, state) {
                          String? filePath;
                          if (state.extra is String) {
                            filePath = state.extra as String;
                          }
                          return DocumentView(filePath: filePath ?? '', isPdfFromStorage: true);
                        },
                      ),
                      GoRoute(path: 'location-view', builder: (context, state) => const LocationView()),
                      GoRoute(
                        path: 'common-list',
                        builder: (context, state) {
                          CommonListArgs? data;
                          if (state.extra is CommonListArgs?) {
                            data = state.extra as CommonListArgs?;
                          }
                          return CommonListScreen(args: data);
                        },
                      ),
                      GoRoute(
                        path: 'week-off-selection',
                        builder: (context, state) {
                          List<DateTime>? dates;
                          if (state.extra is List<DateTime>?) {
                            dates = state.extra as List<DateTime>?;
                          }
                          return MultiDateSelectionView(initialSelectedDates: dates ?? []);
                        },
                      ),
                    ],
                  ),
                  GoRoute(
                    path: 'guard-details',
                    builder: (context, state) {
                      GuardResponseData? guardDetails;
                      if (state.extra is GuardResponseData?) {
                        guardDetails = state.extra as GuardResponseData?;
                      }
                      return GuardDetailsView(guardDetails: guardDetails);
                    },
                    routes: [
                      GoRoute(
                        path: 'document-view',
                        builder: (context, state) {
                          String? filePath;
                          if (state.extra is String) {
                            filePath = state.extra as String;
                          }
                          return DocumentView(filePath: filePath ?? '');
                        },
                      ),
                    ],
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
                    routes: [
                      GoRoute(
                        path: 'common-list',
                        builder: (context, state) {
                          CommonListArgs? data;
                          if (state.extra is CommonListArgs?) {
                            data = state.extra as CommonListArgs?;
                          }
                          return CommonListScreen(args: data);
                        },
                      ),
                      GoRoute(path: 'location-view', builder: (context, state) => const LocationView()),
                    ],
                  ),
                ],
              ),

              ///Create Shifting
              GoRoute(
                path: 'shifting-list',
                builder: (context, state) => const ShiftingListView(),
                routes: [
                  GoRoute(
                    path: 'create-shifting',
                    builder: (context, state) {
                      CreateShiftingArgs? data;
                      if (state.extra is CreateShiftingArgs?) {
                        data = state.extra as CreateShiftingArgs?;
                      }
                      return CreateShiftingScreen(args: data);
                    },
                  ),
                ],
              ),

              ///Assign Guard
              GoRoute(
                path: 'schedule-list',
                builder: (context, state) => const ScheduleListScreen(),
                routes: [
                  GoRoute(
                    path: 'assign-guard',
                    builder: (context, state) {
                      ScheduleResponseData? data;
                      if (state.extra is ScheduleResponseData?) {
                        data = state.extra as ScheduleResponseData?;
                      }
                      return AssignGuardView(args: data);
                    },
                    routes: [
                      GoRoute(
                        path: 'common-list',
                        builder: (context, state) {
                          CommonListArgs? data;
                          if (state.extra is CommonListArgs?) {
                            data = state.extra as CommonListArgs?;
                          }
                          return CommonListScreen(args: data);
                        },
                      ),
                    ],
                  ),
                ],
              ),

              ///task
              GoRoute(
                path: 'task-list',
                builder: (context, state) => const TaskListScreen(),
                routes: [
                  GoRoute(
                    path: 'task-details',
                    builder: (context, state) {
                      TaskDetailsArgs? args;
                      if (state.extra is TaskDetailsArgs) {
                        args = state.extra as TaskDetailsArgs;
                      }
                      return TaskDetailsView(args: args);
                    },
                  ),
                  GoRoute(
                    path: 'add-task',
                    builder: (context, state) {
                      TaskResponseData? data;
                      if (state.extra is TaskResponseData?) {
                        data = state.extra as TaskResponseData?;
                      }
                      return AddTaskView(args: data);
                    },
                    routes: [
                      GoRoute(
                        path: 'document-view',
                        builder: (context, state) {
                          String? filePath;
                          if (state.extra is String) {
                            filePath = state.extra as String;
                          }
                          return DocumentView(filePath: filePath ?? '');
                        },
                      ),
                      GoRoute(
                        path: 'common-list',
                        builder: (context, state) {
                          CommonListArgs? data;
                          if (state.extra is CommonListArgs?) {
                            data = state.extra as CommonListArgs?;
                          }
                          return CommonListScreen(args: data);
                        },
                      ),
                    ],
                  ),
                ],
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
                      GoRoute(
                        path: 'location-provider',
                        builder: (context, state) {
                          LocationArgs? data;
                          if (state.extra is LocationArgs?) {
                            data = state.extra as LocationArgs?;
                          }
                          return LocationProviderView(args: data);
                        },
                      ),

                      ///create manual attendance view
                      GoRoute(
                        path: 'create-manual-attendance',
                        builder: (context, state) {
                          ViewAttendanceInfoArgs? data;
                          if (state.extra is ViewAttendanceInfoArgs?) {
                            data = state.extra as ViewAttendanceInfoArgs?;
                          }
                          return AddManualAttendanceView(args: data);
                        },
                        routes: [
                          GoRoute(
                            path: 'common-list',
                            builder: (context, state) {
                              CommonListArgs? data;
                              if (state.extra is CommonListArgs?) {
                                data = state.extra as CommonListArgs?;
                              }
                              return CommonListScreen(args: data);
                            },
                          ),
                        ],
                      ),

                      ///view info data from Company
                      GoRoute(
                        path: 'view-attendance-info',
                        builder: (context, state) {
                          ViewAttendanceInfoArgs? data;
                          if (state.extra is ViewAttendanceInfoArgs?) {
                            data = state.extra as ViewAttendanceInfoArgs?;
                          }
                          return ViewAttendanceInfoScreen(args: data);
                        },
                        routes: [
                          ///create manual attendance view
                          GoRoute(
                            path: 'create-manual-attendance',
                            builder: (context, state) {
                              ViewAttendanceInfoArgs? data;
                              if (state.extra is ViewAttendanceInfoArgs?) {
                                data = state.extra as ViewAttendanceInfoArgs?;
                              }
                              return AddManualAttendanceView(args: data);
                            },
                            routes: [
                              GoRoute(
                                path: 'common-list',
                                builder: (context, state) {
                                  CommonListArgs? data;
                                  if (state.extra is CommonListArgs?) {
                                    data = state.extra as CommonListArgs?;
                                  }
                                  return CommonListScreen(args: data);
                                },
                              ),
                            ],
                          ),
                        ],
                      ),
                    ],
                  ),

                  ///leave screen
                  GoRoute(
                    path: 'leave',
                    builder: (context, state) => const LeaveView(),
                    routes: [
                      GoRoute(
                        path: 'apply-leave',
                        builder: (context, state) {
                          LeaveResponseData? data;
                          if (state.extra is LeaveResponseData?) {
                            data = state.extra as LeaveResponseData?;
                          }
                          return ApplyLeaveScreen(args: data);
                        },
                        routes: [
                          GoRoute(
                            path: 'common-list',
                            builder: (context, state) {
                              CommonListArgs? data;
                              if (state.extra is CommonListArgs?) {
                                data = state.extra as CommonListArgs?;
                              }
                              return CommonListScreen(args: data);
                            },
                          ),
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'leave-balance',
                        builder: (context, state) => const LeaveBalanceScreen(),
                        routes: [
                          GoRoute(
                            path: 'apply-leave',
                            builder: (context, state) {
                              LeaveResponseData? data;
                              if (state.extra is LeaveResponseData?) {
                                data = state.extra as LeaveResponseData?;
                              }
                              return ApplyLeaveScreen(args: data);
                            },
                            routes: [
                              GoRoute(
                                path: 'common-list',
                                builder: (context, state) {
                                  CommonListArgs? data;
                                  if (state.extra is CommonListArgs?) {
                                    data = state.extra as CommonListArgs?;
                                  }
                                  return CommonListScreen(args: data);
                                },
                              ),
                              GoRoute(
                                path: 'document-view',
                                builder: (context, state) {
                                  String? filePath;
                                  if (state.extra is String) {
                                    filePath = state.extra as String;
                                  }
                                  return DocumentView(filePath: filePath ?? '');
                                },
                              ),
                            ],
                          ),
                          GoRoute(
                            path: 'leave-details',
                            builder: (context, state) {
                              String? leaveId;
                              if (state.extra is String) {
                                leaveId = state.extra as String;
                              }
                              return LeaveDetailsScreen(leaveId: leaveId ?? '');
                            },
                            routes: [
                              GoRoute(
                                path: 'document-view',
                                builder: (context, state) {
                                  String? filePath;
                                  if (state.extra is String) {
                                    filePath = state.extra as String;
                                  }
                                  return DocumentView(filePath: filePath ?? '');
                                },
                              ),
                            ],
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'leave-details',
                        builder: (context, state) {
                          String? leaveId;
                          if (state.extra is String) {
                            leaveId = state.extra as String;
                          }
                          return LeaveDetailsScreen(leaveId: leaveId ?? '');
                        },
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                        ],
                      ),
                    ],
                  ),

                  ///visitor-log screen
                  GoRoute(
                    path: 'visitor-log',
                    builder: (context, state) => const VisitorLogView(),
                    routes: [
                      GoRoute(
                        path: 'visitor-entry',
                        builder: (context, state) {
                          AddVisitorArgs? data;
                          if (state.extra is AddVisitorArgs?) {
                            data = state.extra as AddVisitorArgs?;
                          }
                          return VisitorEntryScreen(data: data);
                        },
                        routes: [
                          GoRoute(
                            path: 'common-list',
                            builder: (context, state) {
                              CommonListArgs? data;
                              if (state.extra is CommonListArgs?) {
                                data = state.extra as CommonListArgs?;
                              }
                              return CommonListScreen(args: data);
                            },
                          ),
                        ],
                      ),
                    ],
                  ),

                  ///sos screen
                  GoRoute(path: 'sos-screen', builder: (context, state) => const SosScreen()),

                  ///instruction screen
                  GoRoute(
                    path: 'instruction',
                    builder: (context, state) => const InstructionView(),
                    routes: [
                      GoRoute(
                        path: 'instruction-entry',
                        builder: (context, state) {
                          AddInstructionArgs? data;
                          if (state.extra is AddInstructionArgs?) {
                            data = state.extra as AddInstructionArgs?;
                          }
                          return AddInstructionView(args: data);
                        },
                      ),
                    ],
                  ),

                  ///payroll screen
                  GoRoute(
                    path: 'payslips',
                    builder: (context, state) => const PayrollScreen(),
                    routes: [
                      GoRoute(
                        path: 'payroll-history',
                        builder: (context, state) => const PayrollHistoryView(),
                        routes: [],
                      ),
                      GoRoute(
                        path: 'payroll-details',
                        builder: (context, state) {
                          PaySlipsDetailsArgs? data;
                          if (state.extra is PaySlipsDetailsArgs?) {
                            data = state.extra as PaySlipsDetailsArgs?;
                          }
                          return PayslipsDetailsView(args: data);
                        },
                      ),
                    ],
                  ),

                  ///company-payroll
                  GoRoute(
                    path: 'company-payroll',
                    builder: (context, state) => const PayrollListScreen(),
                    routes: [
                      GoRoute(
                        path: 'manage-payslips',
                        builder: (context, state) {
                          /*CreatePaySlipArgs? data;
                          if (state.extra is CreatePaySlipArgs?) {
                            data = state.extra as CreatePaySlipArgs?;
                          }*/
                          return const ManagePayslipsView();
                        },
                        routes: [
                          GoRoute(
                            path: 'leave-summary',
                            builder: (context, state) {
                              LeaveSummaryArgs? args;
                              if (state.extra is LeaveSummaryArgs?) {
                                args = state.extra as LeaveSummaryArgs?;
                              }
                              return LeaveSummaryView(args: args);
                            },
                          ),
                          GoRoute(
                            path: 'review-all-employees',
                            builder: (context, state) {
                              MonthlySalaryArgs? data;
                              if (state.extra is MonthlySalaryArgs?) {
                                data = state.extra as MonthlySalaryArgs?;
                              }
                              return ReviewAllEmployeesView(args: data);
                            },
                          ),
                          GoRoute(
                            path: 'bank-bonus-overtime',
                            builder: (context, state) {
                              BankBonusOvertimeArgs? data;
                              if (state.extra is BankBonusOvertimeArgs?) {
                                data = state.extra as BankBonusOvertimeArgs?;
                              }
                              return BankBonusOvertimeListScreen(args: data);
                            },
                          ),
                          GoRoute(
                            path: 'process-payroll',
                            builder: (context, state) {
                              ProcessPayrollArgs? data;
                              if (state.extra is ProcessPayrollArgs?) {
                                data = state.extra as ProcessPayrollArgs?;
                              }
                              return ProcessPayrollScreen(args: data);
                            },
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'add-payroll',
                        builder: (context, state) {
                          PayrollResponseData? data;
                          if (state.extra is PayrollResponseData?) {
                            data = state.extra as PayrollResponseData?;
                          }
                          return AddPayrollView(args: data);
                        },
                        routes: [
                          GoRoute(
                            path: 'common-list',
                            builder: (context, state) {
                              CommonListArgs? data;
                              if (state.extra is CommonListArgs?) {
                                data = state.extra as CommonListArgs?;
                              }
                              return CommonListScreen(args: data);
                            },
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'release-salary',
                        builder: (context, state) {
                          ReleaseSalaryArgs? data;
                          if (state.extra is ReleaseSalaryArgs?) {
                            data = state.extra as ReleaseSalaryArgs?;
                          }
                          return ReleaseSalaryView(args: data);
                        },
                        routes: [
                          GoRoute(
                            path: 'create-pay-slip',
                            builder: (context, state) {
                              CreatePaySlipArgs? data;
                              if (state.extra is CreatePaySlipArgs?) {
                                data = state.extra as CreatePaySlipArgs?;
                              }
                              return CreatePaySlipView(args: data);
                            },
                          ),
                        ],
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
                              noteId: data?.noteId,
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
                  GoRoute(
                    path: 'shift',
                    builder: (context, state) => const ShiftScreen(args: ShiftArgument(isShowLeading: false)),
                    routes: [
                      GoRoute(
                        path: 'shift-details',
                        builder: (context, state) {
                          GuardShiftData? data;
                          if (state.extra is GuardShiftData?) {
                            data = state.extra as GuardShiftData?;
                          }
                          return ShiftDetailsView(data: data);
                        },
                      ),
                    ],
                  ),

                  ///Create Shifting
                  GoRoute(
                    path: 'shifting-list',
                    builder: (context, state) => const ShiftingListView(),
                    routes: [
                      GoRoute(
                        path: 'create-shifting',
                        builder: (context, state) {
                          CreateShiftingArgs? data;
                          if (state.extra is CreateShiftingArgs?) {
                            data = state.extra as CreateShiftingArgs?;
                          }
                          return CreateShiftingScreen(args: data);
                        },
                      ),
                    ],
                  ),

                  ///Assign Guard
                  GoRoute(
                    path: 'schedule-list',
                    builder: (context, state) => const ScheduleListScreen(),
                    routes: [
                      GoRoute(
                        path: 'assign-guard',
                        builder: (context, state) {
                          ScheduleResponseData? data;
                          if (state.extra is ScheduleResponseData?) {
                            data = state.extra as ScheduleResponseData?;
                          }
                          return AssignGuardView(args: data);
                        },
                        routes: [
                          GoRoute(
                            path: 'common-list',
                            builder: (context, state) {
                              CommonListArgs? data;
                              if (state.extra is CommonListArgs?) {
                                data = state.extra as CommonListArgs?;
                              }
                              return CommonListScreen(args: data);
                            },
                          ),
                        ],
                      ),
                    ],
                  ),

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
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '', isPdfFromStorage: true);
                            },
                          ),
                          GoRoute(path: 'location-view', builder: (context, state) => const LocationView()),
                          GoRoute(
                            path: 'common-list',
                            builder: (context, state) {
                              CommonListArgs? data;
                              if (state.extra is CommonListArgs?) {
                                data = state.extra as CommonListArgs?;
                              }
                              return CommonListScreen(args: data);
                            },
                          ),
                          GoRoute(
                            path: 'week-off-selection',
                            builder: (context, state) {
                              List<DateTime>? dates;
                              if (state.extra is List<DateTime>?) {
                                dates = state.extra as List<DateTime>?;
                              }
                              return MultiDateSelectionView(initialSelectedDates: dates ?? []);
                            },
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'guard-details',
                        builder: (context, state) {
                          GuardResponseData? guardDetails;
                          if (state.extra is GuardResponseData?) {
                            guardDetails = state.extra as GuardResponseData?;
                          }
                          return GuardDetailsView(guardDetails: guardDetails);
                        },
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                        ],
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
                        routes: [
                          GoRoute(
                            path: 'common-list',
                            builder: (context, state) {
                              CommonListArgs? data;
                              if (state.extra is CommonListArgs?) {
                                data = state.extra as CommonListArgs?;
                              }
                              return CommonListScreen(args: data);
                            },
                          ),
                          GoRoute(path: 'location-view', builder: (context, state) => const LocationView()),
                        ],
                      ),
                    ],
                  ),

                  /// createGuardTypeList screen
                  GoRoute(
                    path: 'create-guard-type-list-view',
                    builder: (context, state) => const CreateGuardTypeView(),
                  ),

                  ///task
                  GoRoute(
                    path: 'task-list',
                    builder: (context, state) => const TaskListScreen(),
                    routes: [
                      GoRoute(
                        path: 'task-details',
                        builder: (context, state) {
                          TaskDetailsArgs? args;
                          if (state.extra is TaskDetailsArgs) {
                            args = state.extra as TaskDetailsArgs;
                          }
                          return TaskDetailsView(args: args);
                        },
                      ),
                      GoRoute(
                        path: 'add-task',
                        builder: (context, state) {
                          TaskResponseData? data;
                          if (state.extra is TaskResponseData?) {
                            data = state.extra as TaskResponseData?;
                          }
                          return AddTaskView(args: data);
                        },
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                          GoRoute(
                            path: 'common-list',
                            builder: (context, state) {
                              CommonListArgs? data;
                              if (state.extra is CommonListArgs?) {
                                data = state.extra as CommonListArgs?;
                              }
                              return CommonListScreen(args: data);
                            },
                          ),
                        ],
                      ),
                    ],
                  ),

                  ///Role & Permission
                  GoRoute(
                    path: 'role-permission',
                    builder: (context, state) => const RolePermissionView(),
                    routes: [
                      ///Supervisor
                      GoRoute(
                        path: 'supervisor-list',
                        builder: (context, state) => const SupervisorListScreen(),
                        routes: [
                          GoRoute(
                            path: 'add-supervisor',
                            builder: (context, state) {
                              SupervisorResponseData? data;
                              if (state.extra is SupervisorResponseData?) {
                                data = state.extra as SupervisorResponseData?;
                              }
                              return AddSupervisorScreen(args: data);
                            },
                          ),
                        ],
                      ),

                      ///Role Permission
                      GoRoute(
                        path: 'role-list',
                        builder: (context, state) => const RoleListView(),
                        routes: [
                          GoRoute(
                            path: 'add-role',
                            builder: (context, state) {
                              AddRoleArgs? data;
                              if (state.extra is AddRoleArgs?) {
                                data = state.extra as AddRoleArgs?;
                              }
                              return AddRoleView(args: data);
                            },
                          ),
                        ],
                      ),
                    ],
                  ),

                  ///complaints
                  GoRoute(
                    path: 'complaint',
                    builder: (context, state) => const ComplaintListScreen(),
                    routes: [
                      GoRoute(
                        path: 'add-complaint',
                        builder: (context, state) {
                          ComplaintResponseData? data;
                          if (state.extra is ComplaintResponseData?) {
                            data = state.extra as ComplaintResponseData?;
                          }
                          return AddComplaintView(args: data);
                        },
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'update-complaint',
                        builder: (context, state) {
                          ComplaintResponseData? data;
                          if (state.extra is ComplaintResponseData) {
                            data = state.extra as ComplaintResponseData;
                          }
                          return UpdateComplaintView(args: data ?? const ComplaintResponseData());
                        },
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'complaint-details',
                        builder: (context, state) {
                          ComplaintResponseData? data;
                          if (state.extra is ComplaintResponseData) {
                            data = state.extra as ComplaintResponseData;
                          }
                          return ComplaintDetailsView(args: data ?? const ComplaintResponseData());
                        },
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              String? filePath;
                              if (state.extra is String) {
                                filePath = state.extra as String;
                              }
                              return DocumentView(filePath: filePath ?? '');
                            },
                          ),
                          GoRoute(
                            path: 'update-complaint',
                            builder: (context, state) {
                              ComplaintResponseData? data;
                              if (state.extra is ComplaintResponseData) {
                                data = state.extra as ComplaintResponseData;
                              }
                              return UpdateComplaintView(args: data ?? const ComplaintResponseData());
                            },
                            routes: [
                              GoRoute(
                                path: 'document-view',
                                builder: (context, state) {
                                  String? filePath;
                                  if (state.extra is String) {
                                    filePath = state.extra as String;
                                  }
                                  return DocumentView(filePath: filePath ?? '');
                                },
                              ),
                            ],
                          ),
                          GoRoute(
                            path: 'add-complaint',
                            builder: (context, state) {
                              ComplaintResponseData? data;
                              if (state.extra is ComplaintResponseData?) {
                                data = state.extra as ComplaintResponseData?;
                              }
                              return AddComplaintView(args: data);
                            },
                            routes: [
                              GoRoute(
                                path: 'document-view',
                                builder: (context, state) {
                                  String? filePath;
                                  if (state.extra is String) {
                                    filePath = state.extra as String;
                                  }
                                  return DocumentView(filePath: filePath ?? '');
                                },
                              ),
                            ],
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'document-view',
                        builder: (context, state) {
                          String? filePath;
                          if (state.extra is String) {
                            filePath = state.extra as String;
                          }
                          return DocumentView(filePath: filePath ?? '');
                        },
                      ),
                    ],
                  ),
                ],
              ),

              ///attendance-info screen
              GoRoute(
                path: 'attendance-info',
                builder: (context, state) {
                  AttendanceArgs? data;
                  if (state.extra is AttendanceArgs?) {
                    data = state.extra as AttendanceArgs?;
                  }
                  return AttendanceInfoView(args: data);
                },
                routes: [
                  GoRoute(
                    path: 'location-provider',
                    builder: (context, state) {
                      LocationArgs? data;
                      if (state.extra is LocationArgs?) {
                        data = state.extra as LocationArgs?;
                      }
                      return LocationProviderView(args: data);
                    },
                  ),
                  GoRoute(
                    path: 'attendance',
                    builder: (context, state) => const AttendanceView(),
                    routes: [
                      GoRoute(
                        path: 'location-provider',
                        builder: (context, state) {
                          LocationArgs? data;
                          if (state.extra is LocationArgs?) {
                            data = state.extra as LocationArgs?;
                          }
                          return LocationProviderView(args: data);
                        },
                      ),
                    ],
                  ),
                ],
              ),

              /// shifting entry
              GoRoute(
                path: 'create-shifting',
                builder: (context, state) {
                  CreateShiftingArgs? data;
                  if (state.extra is CreateShiftingArgs?) {
                    data = state.extra as CreateShiftingArgs?;
                  }
                  return CreateShiftingScreen(args: data);
                },
              ),

              ///instruction entry
              GoRoute(
                path: 'instruction-entry',
                builder: (context, state) {
                  AddInstructionArgs? data;
                  if (state.extra is AddInstructionArgs?) {
                    data = state.extra as AddInstructionArgs?;
                  }
                  return AddInstructionView(args: data);
                },
              ),

              ///language screen
              GoRoute(path: 'language', builder: (context, state) => const LanguageScreen()),

              ///change password screen
              GoRoute(path: 'change-password', builder: (context, state) => const ChangePasswordView()),

              ///leave setting screen
              GoRoute(path: 'leave-setting', builder: (context, state) => const LeaveSettingView()),

              ///leave policy
              GoRoute(
                path: 'leave-policy',
                builder: (context, state) => const LeavePolicyView(),
                routes: [
                  GoRoute(
                    path: 'add-leave-policy',
                    builder: (context, state) {
                      LeavePolicyRequest? data;
                      if (state.extra is LeavePolicyRequest?) {
                        data = state.extra as LeavePolicyRequest?;
                      }
                      return AddLeavePolicyView(args: data);
                    },
                  ),
                ],
              ),

              GoRoute(
                path: 'legal',
                builder: (context, state) => const LegalDataView(),
                routes: [
                  GoRoute(
                    path: 'add-legal-data',
                    builder: (context, state) {
                      LegalDataRequest? data;
                      if (state.extra is LegalDataRequest?) {
                        data = state.extra as LegalDataRequest?;
                      }
                      return AddLegalDataView(args: data);
                    },
                  ),
                  GoRoute(
                    path: 'legal-data-details',
                    builder: (context, state) {
                      LegalDataRequest? data;
                      if (state.extra is LegalDataRequest?) {
                        data = state.extra as LegalDataRequest?;
                      }
                      return LegalDataDetailsView(args: data);
                    },
                  ),
                ],
              ),

              ///holiday setting
              GoRoute(
                path: 'holiday-setting',
                builder: (context, state) => const HolidayListView(),
                routes: [
                  GoRoute(
                    path: 'add-holiday',
                    builder: (context, state) {
                      HolidayResponseData? data;
                      if (state.extra is HolidayResponseData?) {
                        data = state.extra as HolidayResponseData?;
                      }
                      return AddHolidayView(args: data);
                    },
                  ),
                ],
              ),

              ///contact support
              GoRoute(
                path: 'ticket-list',
                builder: (context, state) => const TicketListView(),
                routes: [
                  GoRoute(
                    path: 'create-ticket',
                    builder: (context, state) {
                      return const CreateTicketView();
                    },
                  ),
                  GoRoute(
                    path: 'ticket-conversation',
                    builder: (context, state) {
                      TicketConversationArgument? data;
                      if (state.extra is TicketConversationArgument?) {
                        data = state.extra as TicketConversationArgument?;
                      }
                      return TicketConversationView(args: data);
                    },
                  ),
                ],
              ),

              /// availability setting
              GoRoute(path: 'availability-setting', builder: (context, state) => const AvailabilitySettingView()),
              GoRoute(
                path: 'common-setting',
                builder: (context, state) {
                  UpdateAttendanceSettingArgs? args;
                  if (state.extra is UpdateAttendanceSettingArgs?) {
                    args = state.extra as UpdateAttendanceSettingArgs?;
                  }
                  return CommonSettingView(args: args);
                },
              ),

              ///company setting screen
              GoRoute(
                path: 'company-settings',
                builder: (context, state) => const CompanySettingsView(),
                routes: [
                  GoRoute(
                    path: 'common-list',
                    builder: (context, state) {
                      CommonListArgs? data;
                      if (state.extra is CommonListArgs?) {
                        data = state.extra as CommonListArgs?;
                      }
                      return CommonListScreen(args: data);
                    },
                  ),
                  GoRoute(
                    path: 'document-view',
                    builder: (context, state) {
                      String? filePath;
                      if (state.extra is String) {
                        filePath = state.extra as String;
                      }
                      return DocumentView(filePath: filePath ?? '');
                    },
                  ),
                ],
              ),

              ///guard shift screen
              GoRoute(
                path: 'shift-details',
                builder: (context, state) {
                  GuardShiftData? data;
                  if (state.extra is GuardShiftData?) {
                    data = state.extra as GuardShiftData?;
                  }
                  return ShiftDetailsView(data: data);
                },
              ),

              ///attach notes documents
              GoRoute(
                path: 'notes-documents',
                builder: (context, state) {
                  AttachDocumentArgs? data;
                  if (state.extra is AttachDocumentArgs?) {
                    data = state.extra as AttachDocumentArgs?;
                  }
                  return AttachNotesDocumentsView(args: data);
                },
                routes: [
                  GoRoute(
                    path: 'document-view',
                    builder: (context, state) {
                      String? filePath;
                      if (state.extra is String) {
                        filePath = state.extra as String;
                      }
                      return DocumentView(filePath: filePath ?? '');
                    },
                  ),
                ],
              ),

              ///document view
              GoRoute(
                path: 'document-view',
                builder: (context, state) {
                  String? filePath;
                  if (state.extra is String) {
                    filePath = state.extra as String;
                  }
                  return DocumentView(filePath: filePath ?? '');
                },
              ),
            ],
          ),
        ],
      ),
    ],
  );
}
