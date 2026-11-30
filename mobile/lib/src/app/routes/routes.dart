import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/auth_navigation_data_model.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/data/model/profile_update_request_model.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/data/services/network/request/legal_data_request.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/data/services/network/response/holiday_response.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/data/services/network/response/news_response_data.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/data/services/network/response/supervisor_response_data.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/ui/attendance/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/auth/login/widgets/google_auth_verify.dart';
import 'package:security_saas/src/presentation/ui/common/location_provider/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/employee_availability/employee_availability_view.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_bloc.dart';
import 'package:security_saas/src/presentation/ui/home/security/logic/home_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/account_delete_request/account_delete_request_list_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/manage_payslips_args.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/bank_bonus_overtime/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/payroll_penalty_list/payroll_penalty_list_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/review_all_employees/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/create_pay_slip/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/complaint_flow.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/delivery_details_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/delivery_list_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/types/delivery_type_list_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/change_credential/change_credential_screen.dart';
import 'package:security_saas/src/presentation/ui/profile/options/employee_notes/employee_notes_view.dart'
    as security_notes;
import 'package:security_saas/src/presentation/ui/profile/options/incident_report/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/add_instruction/add_instruction_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/add_instruction/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/leave_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/manual_entry_list_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/missed_selfie_actions/missed_selfie_action_detail_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/missed_selfie_actions/missed_selfie_actions_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payslips/payslips_details/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/peer_verification_list_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/policy/assigned_policy/assigned_policy_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/policy/company/add_policy/add_policy_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/policy/company/company_policy_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/add_role/add_role_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/role_list/role_list_view.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_detail/visitor_detail_view.dart';
import 'package:security_saas/src/presentation/ui/qr_attendance/qr_scan_purpose.dart';
import 'package:security_saas/src/presentation/ui/qr_attendance/qr_scan_view.dart';
import 'package:security_saas/src/presentation/ui/qr_attendance/selfie_verification_route_extra.dart';
import 'package:security_saas/src/presentation/ui/qr_attendance/selfie_verification_view.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/attendance_grace_settings_view.dart';
import 'package:security_saas/src/presentation/ui/settings/option/chat/chat_flow_view.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/create_ticket/create_ticket_view.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/ticket_conversation_view.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/support_ticket_flow.dart';
import 'package:security_saas/src/presentation/ui/settings/option/google_auth/google_auth_view.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/details/logic/leave_policy_details_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/profile_update_requests/logic/profile_update_request_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/profile_update_requests/profile_update_request_details_screen.dart';
import 'package:security_saas/src/presentation/ui/settings/option/selfie_reminder_settings/selfie_reminder_settings_screen.dart';
import 'package:security_saas/src/presentation/ui/settings/option/site_qr_code_view.dart';
import 'package:security_saas/src/presentation/ui/site_detail/site_detail_view.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks/employee_task_details_view.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

extension BuildContextExtension on BuildContext {
  String get currentPath => GoRouterState.of(this).uri.path;
}

/// Builds [SelfieVerificationView] with either an existing [HomeBloc] or a new bloc
/// seeded from [SelfieVerificationRouteExtra] when opened from notifications.
Widget buildSelfieVerificationRoute(BuildContext context, GoRouterState state) {
  final extra = state.extra;
  if (extra is HomeBloc) {
    return BlocProvider.value(value: extra, child: const SelfieVerificationView());
  }

  String? notificationAttendanceId;
  String? notificationSelfieReminderId;
  var notificationIsWarning = false;
  if (extra is SelfieVerificationRouteExtra) {
    notificationAttendanceId = extra.attendanceId?.trim();
    if (notificationAttendanceId?.isEmpty ?? true) notificationAttendanceId = null;

    notificationSelfieReminderId = extra.selfieReminderId?.trim();
    if (notificationSelfieReminderId?.isEmpty ?? true) notificationSelfieReminderId = null;
    notificationIsWarning = extra.isWarning;
  }

  return BlocProvider(
    create: (context) {
      final homeBloc = HomeBloc(
        guardRepository: RepositoryProvider.of(context),
        commonRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
        localStorageService: DependencyHelper.instance.get(),
        amazonRepository: RepositoryProvider.of(context),
      );
      homeBloc.add(GuardAttendanceEvent());
      homeBloc.add(const RunningSchedule());

      if (notificationAttendanceId != null || notificationSelfieReminderId != null) {
        homeBloc.add(
          PrepareSelfieVerificationFromNotification(
            attendanceId: notificationAttendanceId,
            selfieReminderId: notificationSelfieReminderId,
          ),
        );
      }
      return homeBloc;
    },
    child: SelfieVerificationView(
      requiresReason: notificationIsWarning,
      allowsUnableReason: notificationSelfieReminderId != null,
    ),
  );
}

class AppRoutes with ChangeNotifier {
  AppRoutes({required this.navigatorKey, bool userAuthorized = false})
    : _userAuthorized = userAuthorized,
      _hasForceUpdate = false,
      _isUnderMaintenance = false;

  final GlobalKey<NavigatorState> navigatorKey;

  // ignore: unused_field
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

  void go(String location) => _goRouter.go(location);

  late final GoRouter _goRouter = GoRouter(
    navigatorKey: navigatorKey,
    debugLogDiagnostics: true,
    refreshListenable: this,
    overridePlatformDefaultLocation: true,
    redirect: (context, state) {
      if (_hasForceUpdate) return '/force-update';
      if (_isUnderMaintenance) return '/maintenance';
      // if (!_userAuthorized) return '/login';
      return null;
    },
    initialLocation: '/',
    errorBuilder: (context, state) => MissingRouteScreen(error: state.error),
    routes: [
      GoRoute(
        path: '/employee-task-details',
        builder: (context, state) {
          final args = state.extra as EmployeeTaskDetailsArgs;
          return EmployeeTaskDetailsView(args: args);
        },
      ),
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
                path: 'google-auth-verify',
                builder: (context, state) {
                  final data = state.extra as Map<String, dynamic>;
                  final emailMobile = data['emailMobile'] as EmailMobileInput;
                  final password = data['password'] as String;
                  return GoogleAuthVerify(emailMobile: emailMobile, password: password);
                },
              ),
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
                  ///Alert details
                  GoRoute(
                    path: 'alert-details',
                    builder: (context, state) {
                      String sosId = '';
                      if (state.extra is String && (state.extra as String).trim().isNotEmpty) {
                        sosId = state.extra as String;
                      }
                      return AlertDetailsView(sosAlertId: sosId);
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
                    path: 'task-penalties',
                    builder: (context, state) => const TaskPenaltyListScreen(),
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
                    builder: (context, state) => const SupportTicketEntryView(),
                    routes: [
                      GoRoute(
                        path: 'list',
                        builder: (context, state) {
                          return TicketListView(argument: supportTicketListArgumentFromExtra(state.extra));
                        },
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
                    builder: (context, state) {
                      SiteData? initialSite;
                      if (state.extra is SiteData) {
                        initialSite = state.extra as SiteData;
                      }
                      return ComplaintListScreen(
                        initialSite: initialSite,
                        argument: complaintListArgumentFromExtra(state.extra),
                      );
                    },
                    routes: [
                      GoRoute(
                        path: 'list',
                        builder: (context, state) {
                          return ComplaintListScreen(argument: complaintListArgumentFromExtra(state.extra));
                        },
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
                  GoRoute(path: 'selfie-verification', builder: buildSelfieVerificationRoute),

                  /// profile update request
                  GoRoute(
                    path: 'profile-update-request-details',
                    builder: (context, state) {
                      final extra = state.extra;
                      String requestId = '';
                      if (extra is Map<String, dynamic>) {
                        requestId = (extra['requestId'] as String?) ?? '';
                        final bloc = extra['bloc'] as ProfileUpdateRequestBloc?;
                        final item = extra['item'] as ProfileUpdateRequestModel?;
                        if (bloc != null && item != null) {
                          return BlocProvider.value(
                            value: bloc,
                            child: ProfileUpdateRequestDetailsScreen(item: item),
                          );
                        }
                      }
                      return ProfileUpdateRequestDetailsScreen.fromNotification(requestId: requestId);
                    },
                  ),

                  ///Account delete requests
                  GoRoute(
                    path: 'account-delete-requests',
                    builder: (context, state) {
                      final extra = state.extra;
                      final requesterUserType = extra is AccountDeleteRequestListArgs ? extra.requesterUserType : null;
                      return AccountDeleteRequestListScreen(requesterUserType: requesterUserType);
                    },
                  ),

                  ///peer verification
                  GoRoute(path: 'peer-verifications', builder: (context, state) => const PeerVerificationListScreen()),

                  ///incident reports
                  GoRoute(
                    path: 'incident-reports',
                    builder: (context, state) {
                      SiteData? initialSite;
                      if (state.extra is SiteData) {
                        initialSite = state.extra as SiteData;
                      }
                      return IncidentReportListScreen(initialSite: initialSite);
                    },
                    routes: [
                      GoRoute(
                        path: 'incident-report-details',
                        builder: (context, state) {
                          IncidentReportResponseData? data;
                          int? reportType;
                          if (state.extra is IncidentReportDetailsRouteArgs) {
                            final args = state.extra as IncidentReportDetailsRouteArgs;
                            data = args.report;
                            reportType = args.reportType;
                          } else if (state.extra is IncidentReportResponseData) {
                            data = state.extra as IncidentReportResponseData;
                          }
                          return IncidentReportDetailsView(
                            args: data ?? const IncidentReportResponseData(),
                            reportType: reportType,
                          );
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

                  /// edit-profile
                  GoRoute(path: 'edit-profile', builder: (context, state) => const EditProfileView()),

                  /// guard-details
                  GoRoute(
                    path: 'guard-details',
                    builder: (context, state) {
                      GuardResponseData? guardDetails;
                      if (state.extra is GuardResponseData?) {
                        guardDetails = state.extra as GuardResponseData?;
                      }
                      return GuardDetailsView(initialGuardDetails: guardDetails);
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
                        path: 'payroll-guard-detail',
                        builder: (context, state) {
                          String? id;
                          if (state.extra is String) {
                            id = state.extra as String;
                          }
                          return PayrollGuardDetailsView(guardId: id ?? '');
                        },
                      ),
                    ],
                  ),

                  /// policy (company/supervisor - view/create/edit/delete policies)
                  GoRoute(
                    path: 'policy',
                    builder: (context, state) => const CompanyPolicyView(),
                    routes: [
                      GoRoute(
                        path: 'add-update-policy',
                        builder: (context, state) {
                          PolicyResponse? data;
                          if (state.extra is PolicyResponse?) {
                            data = state.extra as PolicyResponse?;
                          }
                          return AddPolicyView(editPolicy: data);
                        },
                      ),
                    ],
                  ),

                  /// my-policy (employees - view assigned policies)
                  GoRoute(path: 'my-policy', builder: (context, state) => const MyPolicyView()),

                  /// news (company/supervisor - view/create/edit/delete news)
                  GoRoute(
                    path: 'news',
                    builder: (context, state) => const CompanyNewsView(),
                    routes: [
                      GoRoute(
                        path: 'add-news',
                        builder: (context, state) {
                          NewsData? data;
                          if (state.extra is NewsData?) {
                            data = state.extra as NewsData?;
                          }
                          return AddNewsView(args: data);
                        },
                      ),
                    ],
                  ),

                  /// my-news (assigned news)
                  GoRoute(path: 'my-news', builder: (context, state) => const MyNewsView()),

                  /// announcements (company/supervisor - view/create/edit/delete announcements)
                  GoRoute(
                    path: 'announcements',
                    builder: (context, state) => const CompanyAnnouncementView(),
                    routes: [
                      GoRoute(
                        path: 'add-announcement',
                        builder: (context, state) {
                          NewsData? data;
                          if (state.extra is NewsData?) {
                            data = state.extra as NewsData?;
                          }
                          return AddAnnouncementView(args: data);
                        },
                      ),
                    ],
                  ),

                  /// my-announcements (assigned announcements)
                  GoRoute(path: 'my-announcements', builder: (context, state) => const MyAnnouncementView()),

                  /// attendance-hub / penalties
                  GoRoute(path: 'attendance-hub', builder: (context, state) => const CompanyAttendanceHubScreen()),
                  GoRoute(
                    path: 'attendance-approval',
                    builder: (context, state) => const AttendanceApprovalListScreen(),
                  ),
                  GoRoute(path: 'manual-entry', builder: (context, state) => const ManualEntryListScreen()),
                  GoRoute(
                    path: 'missed-selfie-actions',
                    builder: (context, state) => const MissedSelfieActionsScreen(),
                    routes: [
                      GoRoute(
                        path: 'details',
                        builder: (context, state) {
                          final extra = state.extra;
                          if (extra is MissedSelfieActionDetailArgs) {
                            return MissedSelfieActionDetailScreen(args: extra);
                          }
                          return const SizedBox.shrink();
                        },
                      ),
                    ],
                  ),
                  GoRoute(path: 'company-penalties', builder: (context, state) => const CompanyAttendanceHubScreen()),
                  buildDeliveryRoute(),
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
              GoRoute(
                path: 'sos-screen',
                builder: (context, state) => const SosScreen(),
                routes: [
                  ///sos-history-screen
                  GoRoute(
                    path: 'alert-history',
                    builder: (context, state) => const AlertHistoryView(),
                    routes: [
                      GoRoute(
                        path: 'alert-details',
                        builder: (context, state) {
                          String sosId = '';
                          if (state.extra is String && (state.extra as String).trim().isNotEmpty) {
                            sosId = state.extra as String;
                          }
                          return AlertDetailsView(sosAlertId: sosId);
                        },
                      ),
                    ],
                  ),
                ],
              ),

              ///sos-history-screen
              GoRoute(
                path: 'alert-history',
                builder: (context, state) => const AlertHistoryView(),
                routes: [
                  GoRoute(
                    path: 'alert-details',
                    builder: (context, state) {
                      String sosId = '';
                      if (state.extra is String && (state.extra as String).trim().isNotEmpty) {
                        sosId = state.extra as String;
                      }
                      return AlertDetailsView(sosAlertId: sosId);
                    },
                  ),
                ],
              ),

              ///alert-details from dashboard active SOS cards
              GoRoute(
                path: 'alert-details',
                builder: (context, state) {
                  String sosId = '';
                  if (state.extra is String && (state.extra as String).trim().isNotEmpty) {
                    sosId = state.extra as String;
                  }
                  return AlertDetailsView(sosAlertId: sosId);
                },
              ),

              ///qr-scan screen (guard QR attendance)
              GoRoute(
                path: 'qr-scan',
                builder: (context, state) {
                  final bloc = state.extra as HomeBloc;
                  return BlocProvider.value(value: bloc, child: const QrScanView());
                },
              ),
              GoRoute(path: 'selfie-verification', builder: buildSelfieVerificationRoute),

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

              buildDeliveryRoute(),
              buildIncidentReportsRoute(),
              buildAssetsRoute(),

              ///visitor-logs
              GoRoute(
                path: 'visitor-log',
                builder: (context, state) {
                  SiteData? initialSite = state.extra is SiteData ? state.extra as SiteData : null;
                  return VisitorLogView(initialSite: initialSite);
                },
                routes: [
                  GoRoute(
                    path: 'visitor-qr-scan',
                    builder: (context, state) => const QrScanView(purpose: QrScanPurpose.visitor),
                  ),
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
                  GoRoute(
                    path: 'visitor-detail',
                    builder: (context, state) {
                      final data = state.extra as VisitorData;
                      return VisitorDetailView(data: data);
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
                ],
              ),

              /// employee availability screen
              GoRoute(path: 'employee-availability', builder: (context, state) => const EmployeeAvailabilityView()),

              ///add guard screen
              GoRoute(
                path: 'guard-list',
                builder: (context, state) {
                  SiteData? initialSite = state.extra is SiteData ? state.extra as SiteData : null;
                  return GuardListScreen(initialSite: initialSite);
                },
                routes: [
                  GoRoute(path: '2fa-status', builder: (context, state) => const GoogleAuthView()),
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
                    path: 'change-password',
                    builder: (context, state) {
                      String userId = '';
                      String userName = '';
                      final data = state.extra as Map<String, dynamic>;
                      userId = data['userId'] as String;
                      userName = data['userName'] as String;

                      return GuardChangePasswordView(userId: userId, userName: userName);
                    },
                  ),
                  GoRoute(
                    path: 'guard-details',
                    builder: (context, state) {
                      GuardResponseData? guardDetails;
                      if (state.extra is GuardResponseData?) {
                        guardDetails = state.extra as GuardResponseData?;
                      }
                      return GuardDetailsView(initialGuardDetails: guardDetails);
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
                        path: 'payroll-guard-detail',
                        builder: (context, state) {
                          String? id;
                          if (state.extra is String) {
                            id = state.extra as String;
                          }
                          return PayrollGuardDetailsView(guardId: id ?? '');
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
                  GoRoute(path: '2fa-status', builder: (context, state) => const GoogleAuthView()),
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
                          radius: data?.radius,
                          latLng: LatLng(data?.latLng?.latitude ?? 0, data?.latLng?.longitude ?? 0),
                          displayAddress: data?.displayAddress ?? '',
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
                  GoRoute(
                    path: 'change-password',
                    builder: (context, state) {
                      String userId = '';
                      String userName = '';
                      final data = state.extra as Map<String, dynamic>;
                      userId = data['userId'] as String;
                      userName = data['userName'] as String;

                      return GuardChangePasswordView(userId: userId, userName: userName);
                    },
                  ),
                  GoRoute(
                    path: 'site-detail',
                    builder: (context, state) {
                      final site = state.extra as SiteData;
                      return SiteDetailView(site: site);
                    },
                  ),
                ],
              ),

              GoRoute(
                path: 'site-supervisor-list',
                builder: (context, state) => const SiteSupervisorListScreen(),
                routes: [
                  GoRoute(path: '2fa-status', builder: (context, state) => const GoogleAuthView()),
                  GoRoute(
                    path: 'add',
                    builder: (context, state) {
                      final id = state.extra is String ? state.extra as String : null;
                      return SiteSupervisorFormScreen(siteSupervisorId: id);
                    },
                    routes: [
                      GoRoute(
                        path: 'document-view',
                        builder: (context, state) {
                          final filePath = state.extra is String ? state.extra as String : '';
                          return DocumentView(filePath: filePath, isPdfFromStorage: true);
                        },
                      ),
                      GoRoute(
                        path: 'common-list',
                        builder: (context, state) {
                          final data = state.extra is CommonListArgs ? state.extra as CommonListArgs : null;
                          return CommonListScreen(args: data);
                        },
                      ),
                    ],
                  ),
                  GoRoute(
                    path: 'details',
                    builder: (context, state) {
                      final id = state.extra is String ? state.extra as String : '';
                      return SiteSupervisorDetailsScreen(siteSupervisorId: id);
                    },
                    routes: [
                      GoRoute(
                        path: 'document-view',
                        builder: (context, state) {
                          final filePath = state.extra is String ? state.extra as String : '';
                          return DocumentView(filePath: filePath);
                        },
                      ),
                    ],
                  ),
                  GoRoute(
                    path: 'change-password',
                    builder: (context, state) {
                      final data = state.extra as Map<String, dynamic>;
                      return GuardChangePasswordView(
                        userId: data['userId'] as String,
                        userName: data['userName'] as String,
                      );
                    },
                  ),
                ],
              ),

              ///Create Shifting
              GoRoute(
                path: 'shifting-list',
                builder: (context, state) {
                  SiteData? initialSite = state.extra is SiteData ? state.extra as SiteData : null;
                  return ShiftingListView(initialSite: initialSite);
                },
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

              ///Assign Guard
              GoRoute(
                path: 'schedule-list',
                builder: (context, state) {
                  SiteData? initialSite = state.extra is SiteData ? state.extra as SiteData : null;
                  return ScheduleListScreen(initialSite: initialSite);
                },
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
                  GoRoute(
                    path: 'change-period',
                    builder: (context, state) {
                      final data = state.extra is ChangeSchedulePeriodArgs
                          ? state.extra as ChangeSchedulePeriodArgs
                          : ChangeSchedulePeriodArgs(assigneeUserType: UserType.guard.value);
                      return ChangeSchedulePeriodView(args: data);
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
                builder: (context, state) {
                  SiteData? initialSite = state.extra is SiteData ? state.extra as SiteData : null;
                  return TaskListScreen(initialSite: initialSite);
                },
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
                path: 'task-penalties',
                builder: (context, state) => const TaskPenaltyListScreen(),
              ),

              /// penalties / attendance hub (accessible from settings and profile)
              GoRoute(path: 'attendance-hub', builder: (context, state) => const CompanyAttendanceHubScreen()),

              /// profile
              GoRoute(
                path: 'profile',
                builder: (context, state) => const ProfileView(),
                routes: [
                  GoRoute(
                    path: 'profile-update-requests',
                    builder: (context, state) => const ProfileUpdateRequestsScreen(),
                    routes: [
                      GoRoute(
                        path: 'profile-update-request-details',
                        builder: (context, state) {
                          final extra = state.extra;
                          if (extra is Map<String, dynamic>) {
                            final bloc = extra['bloc'] as ProfileUpdateRequestBloc?;
                            final item = extra['item'] as ProfileUpdateRequestModel?;
                            if (bloc != null && item != null) {
                              return BlocProvider.value(
                                value: bloc,
                                child: ProfileUpdateRequestDetailsScreen(item: item),
                              );
                            }
                          }
                          return const ProfileUpdateRequestDetailsScreen.fromNotification(requestId: '');
                        },
                      ),
                    ],
                  ),
                  GoRoute(
                    path: 'account-delete-requests',
                    builder: (context, state) {
                      final extra = state.extra;
                      final requesterUserType = extra is AccountDeleteRequestListArgs ? extra.requesterUserType : null;
                      return AccountDeleteRequestListScreen(requesterUserType: requesterUserType);
                    },
                  ),

                  /// Missed Selfie Actions
                  GoRoute(
                    path: 'missed-selfie-actions',
                    builder: (context, state) => const MissedSelfieActionsScreen(),
                    routes: [
                      GoRoute(
                        path: 'details',
                        builder: (context, state) {
                          final extra = state.extra;
                          if (extra is MissedSelfieActionDetailArgs) {
                            return MissedSelfieActionDetailScreen(args: extra);
                          }
                          return const SizedBox.shrink();
                        },
                      ),
                    ],
                  ),
                  GoRoute(
                    path: 'attendance-approval',
                    builder: (context, state) => const AttendanceApprovalListScreen(),
                  ),
                  GoRoute(
                    path: 'manual-entry',
                    builder: (context, state) {
                      final extra = state.extra as Map<String, dynamic>?;
                      if (extra != null && extra.containsKey('initialSearch')) {
                        return ManualEntryListScreen(
                          initialSearch: extra['initialSearch'] as String?,
                          status: extra['status'] as int?,
                          fromDate: extra['fromDate'] as String?,
                          toDate: extra['toDate'] as String?,
                        );
                      }
                      return const ManualEntryListScreen();
                    },
                  ),
                  GoRoute(path: 'company-penalties', builder: (context, state) => const CompanyAttendanceHubScreen()),
                  GoRoute(path: 'attendance-hub', builder: (context, state) => const CompanyAttendanceHubScreen()),
                  GoRoute(
                    path: 'penalty-options',
                    builder: (context, state) => const PenaltyOptionListView(),
                    routes: [
                      GoRoute(
                        path: 'add',
                        builder: (context, state) {
                          PenaltyOptionModel? option;
                          var readOnly = false;
                          if (state.extra is Map) {
                            final extra = state.extra as Map;
                            option = extra['option'] as PenaltyOptionModel?;
                            readOnly = extra['readOnly'] as bool? ?? false;
                          } else if (state.extra is PenaltyOptionModel) {
                            option = state.extra as PenaltyOptionModel;
                          }
                          return AddPenaltyOptionView(
                            editOption: option,
                            readOnly: readOnly || (option?.isLocked ?? false),
                          );
                        },
                      ),
                    ],
                  ),
                  GoRoute(
                    path: 'assets',
                    builder: (context, state) => const AssetListScreen(),
                    routes: [
                      GoRoute(
                        path: 'asset-details',
                        builder: (context, state) {
                          final extra = state.extra;
                          return AssetDetailsView(asset: extra is AssetModel ? extra : const AssetModel(id: ''));
                        },
                      ),
                    ],
                  ),
                  GoRoute(path: 'asset-categories', builder: (context, state) => const AssetCategoryListView()),
                  buildDeliveryRoute(),

                  ///edit-profile screen
                  GoRoute(
                    path: 'edit-profile',
                    builder: (context, state) => const EditProfileView(),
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

                      /// Change email / mobile flow (company user only).
                      /// extra: ChangeCredentialExtra (defined in edit_profile_view.dart)
                      GoRoute(
                        path: 'change-credential',
                        builder: (context, state) {
                          final extra = state.extra;
                          if (extra is ChangeCredentialExtra) {
                            return ChangeCredentialScreen(args: extra.args, oldCredToken: extra.oldCredToken);
                          }
                          // Fallback — should never happen in practice.
                          return const SizedBox.shrink();
                        },
                      ),
                    ],
                  ),

                  /// Site supervisor's own attendance history.
                  GoRoute(
                    path: 'my-attendance',
                    builder: (context, state) => const AttendanceView(personalAttendance: true),
                  ),

                  ///attendance view
                  GoRoute(
                    path: 'attendance',
                    builder: (context, state) {
                      SiteData? initialSite = state.extra is SiteData ? state.extra as SiteData : null;
                      return AttendanceView(initialSite: initialSite);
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
                    builder: (context, state) {
                      SiteData? initialSite = state.extra is SiteData ? state.extra as SiteData : null;
                      return LeaveView(initialSite: initialSite);
                    },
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
                        path: 'visitor-qr-scan',
                        builder: (context, state) => const QrScanView(purpose: QrScanPurpose.visitor),
                      ),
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
                      GoRoute(
                        path: 'visitor-detail',
                        builder: (context, state) {
                          final data = state.extra as VisitorData;
                          return VisitorDetailView(data: data);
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
                    ],
                  ),

                  ///sos screen
                  GoRoute(
                    path: 'sos-screen',
                    builder: (context, state) => const SosScreen(),
                    routes: [
                      ///sos-history-screen
                      GoRoute(
                        path: 'alert-history',
                        builder: (context, state) => const AlertHistoryView(),
                        routes: [
                          GoRoute(
                            path: 'alert-details',
                            builder: (context, state) {
                              String sosId = '';
                              if (state.extra is String && (state.extra as String).trim().isNotEmpty) {
                                sosId = state.extra as String;
                              }
                              return AlertDetailsView(sosAlertId: sosId);
                            },
                          ),
                        ],
                      ),
                    ],
                  ),

                  ///sos-history-screen
                  GoRoute(
                    path: 'alert-history',
                    builder: (context, state) => const AlertHistoryView(),
                    routes: [
                      GoRoute(
                        path: 'alert-details',
                        builder: (context, state) {
                          String sosId = '';
                          if (state.extra is String && (state.extra as String).trim().isNotEmpty) {
                            sosId = state.extra as String;
                          }
                          return AlertDetailsView(sosAlertId: sosId);
                        },
                      ),
                    ],
                  ),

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
                          final extra = state.extra;
                          final args = extra is ManagePayslipsArgs ? extra : null;
                          return ManagePayslipsView(args: args);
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
                            path: 'payroll-penalty-list',
                            builder: (context, state) {
                              final extra = state.extra;
                              final now = DateTime.now();
                              final args = extra is PayrollPenaltyListArgs
                                  ? extra
                                  : PayrollPenaltyListArgs(month: now.month, year: now.year);
                              return PayrollPenaltyListScreen(args: args);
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
                        path: 'payroll-guard-detail',
                        builder: (context, state) {
                          String? id;
                          if (state.extra is String) {
                            id = state.extra as String;
                          }
                          return PayrollGuardDetailsView(guardId: id ?? '');
                        },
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
                      GoRoute(
                        path: 'change-period',
                        builder: (context, state) {
                          final data = state.extra is ChangeSchedulePeriodArgs
                              ? state.extra as ChangeSchedulePeriodArgs
                              : ChangeSchedulePeriodArgs(assigneeUserType: UserType.guard.value);
                          return ChangeSchedulePeriodView(args: data);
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

                  /// employee availability screen
                  GoRoute(path: 'employee-availability', builder: (context, state) => const EmployeeAvailabilityView()),

                  /// employee notes screen
                  GoRoute(
                    path: 'employee-notes',
                    builder: (context, state) {
                      SiteData? initialSite;
                      if (state.extra is SiteData) {
                        initialSite = state.extra as SiteData;
                      }
                      return security_notes.EmployeeNotesScreen(initialSite: initialSite);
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

                  ///add guard screen
                  GoRoute(
                    path: 'guard-list',
                    builder: (context, state) => const GuardListScreen(),
                    routes: [
                      GoRoute(path: '2fa-status', builder: (context, state) => const GoogleAuthView()),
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
                        path: 'change-password',
                        builder: (context, state) {
                          String userId = '';
                          String userName = '';
                          final data = state.extra as Map<String, dynamic>;
                          userId = data['userId'] as String;
                          userName = data['userName'] as String;

                          return GuardChangePasswordView(userId: userId, userName: userName);
                        },
                      ),
                      GoRoute(
                        path: 'guard-details',
                        builder: (context, state) {
                          GuardResponseData? guardDetails;
                          if (state.extra is GuardResponseData?) {
                            guardDetails = state.extra as GuardResponseData?;
                          }
                          return GuardDetailsView(initialGuardDetails: guardDetails);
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
                            path: 'payroll-guard-detail',
                            builder: (context, state) {
                              String? id;
                              if (state.extra is String) {
                                id = state.extra as String;
                              }
                              return PayrollGuardDetailsView(guardId: id ?? '');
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
                      GoRoute(path: '2fa-status', builder: (context, state) => const GoogleAuthView()),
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
                              radius: data?.radius,
                              latLng: LatLng(data?.latLng?.latitude ?? 0, data?.latLng?.longitude ?? 0),
                              displayAddress: data?.displayAddress ?? '',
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
                      GoRoute(
                        path: 'change-password',
                        builder: (context, state) {
                          String userId = '';
                          String userName = '';
                          final data = state.extra as Map<String, dynamic>;
                          userId = data['userId'] as String;
                          userName = data['userName'] as String;

                          return GuardChangePasswordView(userId: userId, userName: userName);
                        },
                      ),
                      GoRoute(
                        path: 'site-detail',
                        builder: (context, state) {
                          final site = state.extra as SiteData;
                          return SiteDetailView(site: site);
                        },
                      ),
                    ],
                  ),

                  GoRoute(
                    path: 'site-supervisor-list',
                    builder: (context, state) => const SiteSupervisorListScreen(),
                    routes: [
                      GoRoute(path: '2fa-status', builder: (context, state) => const GoogleAuthView()),
                      GoRoute(
                        path: 'add',
                        builder: (context, state) {
                          final id = state.extra is String ? state.extra as String : null;
                          return SiteSupervisorFormScreen(siteSupervisorId: id);
                        },
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              final filePath = state.extra is String ? state.extra as String : '';
                              return DocumentView(filePath: filePath, isPdfFromStorage: true);
                            },
                          ),
                          GoRoute(
                            path: 'common-list',
                            builder: (context, state) {
                              final data = state.extra is CommonListArgs ? state.extra as CommonListArgs : null;
                              return CommonListScreen(args: data);
                            },
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'details',
                        builder: (context, state) {
                          final id = state.extra is String ? state.extra as String : '';
                          return SiteSupervisorDetailsScreen(siteSupervisorId: id);
                        },
                        routes: [
                          GoRoute(
                            path: 'document-view',
                            builder: (context, state) {
                              final filePath = state.extra is String ? state.extra as String : '';
                              return DocumentView(filePath: filePath);
                            },
                          ),
                        ],
                      ),
                      GoRoute(
                        path: 'change-password',
                        builder: (context, state) {
                          final data = state.extra as Map<String, dynamic>;
                          return GuardChangePasswordView(
                            userId: data['userId'] as String,
                            userName: data['userName'] as String,
                          );
                        },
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

                  GoRoute(
                    path: 'task-penalties',
                    builder: (context, state) => const TaskPenaltyListScreen(),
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
                          GoRoute(path: '2fa-status', builder: (context, state) => const GoogleAuthView()),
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
                          GoRoute(
                            path: 'change-password',
                            builder: (context, state) {
                              String userId = '';
                              String userName = '';
                              final data = state.extra as Map<String, dynamic>;
                              userId = data['userId'] as String;
                              userName = data['userName'] as String;

                              return GuardChangePasswordView(userId: userId, userName: userName);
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
                    builder: (context, state) {
                      SiteData? initialSite;
                      if (state.extra is SiteData) {
                        initialSite = state.extra as SiteData;
                      }
                      return ComplaintListScreen(
                        initialSite: initialSite,
                        argument: complaintListArgumentFromExtra(state.extra),
                      );
                    },
                    routes: [
                      GoRoute(
                        path: 'list',
                        builder: (context, state) {
                          return ComplaintListScreen(argument: complaintListArgumentFromExtra(state.extra));
                        },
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

                  ///peer verification
                  GoRoute(path: 'peer-verifications', builder: (context, state) => const PeerVerificationListScreen()),

                  ///incident reports
                  GoRoute(
                    path: 'incident-reports',
                    builder: (context, state) {
                      SiteData? initialSite;
                      if (state.extra is SiteData) {
                        initialSite = state.extra as SiteData;
                      }
                      return IncidentReportListScreen(initialSite: initialSite);
                    },
                    routes: [
                      GoRoute(
                        path: 'incident-report-details',
                        builder: (context, state) {
                          IncidentReportResponseData? data;
                          int? reportType;
                          if (state.extra is IncidentReportDetailsRouteArgs) {
                            final args = state.extra as IncidentReportDetailsRouteArgs;
                            data = args.report;
                            reportType = args.reportType;
                          } else if (state.extra is IncidentReportResponseData) {
                            data = state.extra as IncidentReportResponseData;
                          }
                          return IncidentReportDetailsView(
                            args: data ?? const IncidentReportResponseData(),
                            reportType: reportType,
                          );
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

                  ///leave policy
                  GoRoute(
                    path: 'leave-policy',
                    builder: (context, state) => const LeavePolicyView(),
                    routes: [
                      GoRoute(
                        path: 'add-leave-policy',
                        builder: (context, state) {
                          CustomLeavePolicy? initialPolicy;
                          if (state.extra is CustomLeavePolicy) {
                            initialPolicy = state.extra as CustomLeavePolicy;
                          }
                          return AddLeavePolicyView(initialPolicy: initialPolicy);
                        },
                      ),
                      GoRoute(
                        path: 'details',
                        builder: (context, state) {
                          final policy = state.extra is CustomLeavePolicy
                              ? state.extra as CustomLeavePolicy
                              : const CustomLeavePolicy(id: '', policyName: '', leaveYearType: '');
                          return BlocProvider<LeavePolicyDetailsCubit>(
                            create: (context) => LeavePolicyDetailsCubit(
                              companyRepository: RepositoryProvider.of<CompanyRepository>(context),
                              loadingHandler: LoadingDialogHandler(context: context),
                              policyId: policy.id,
                            ),
                            child: LeavePolicyDetailsView(policy: policy),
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
                    builder: (context, state) => const AttendanceView(personalAttendance: true),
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

              /// policy (company/supervisor - create/edit/delete policies)
              GoRoute(
                path: 'policy',
                builder: (context, state) => const CompanyPolicyView(),
                routes: [
                  GoRoute(
                    path: 'add-update-policy',
                    builder: (context, state) {
                      PolicyResponse? data;
                      if (state.extra is PolicyResponse?) {
                        data = state.extra as PolicyResponse?;
                      }
                      return AddPolicyView(editPolicy: data);
                    },
                  ),
                ],
              ),

              /// my-policy (employees - view assigned policies)
              GoRoute(path: 'my-policy', builder: (context, state) => const MyPolicyView()),

              /// assigned leave policy (guard)
              GoRoute(path: 'my-leave-policy', builder: (context, state) => const GuardLeavePolicyView()),

              ///language screen
              GoRoute(path: 'language', builder: (context, state) => const LanguageScreen()),

              ///peer chat
              GoRoute(
                path: 'chat',
                builder: (context, state) {
                  final params = state.uri.queryParameters;
                  final commonId = params['commonId']?.trim();
                  final senderId = params['senderId']?.trim();
                  return ChatFlowView(
                    initialCommonId: commonId == null || commonId.isEmpty ? null : commonId,
                    initialSenderId: senderId == null || senderId.isEmpty ? null : senderId,
                  );
                },
              ),

              ///change password screen
              GoRoute(path: 'change-password', builder: (context, state) => const ChangePasswordView()),

              ///site qr code screen (for site user type)
              GoRoute(path: 'site-qr-code', builder: (context, state) => const SiteQrCodeView()),

              ///feedback screen
              GoRoute(path: 'feedback', builder: (context, state) => const FeedbackScreen()),

              ///leave setting screen
              GoRoute(path: 'leave-setting', builder: (context, state) => const LeaveSettingView()),
              GoRoute(path: '2fa-status', builder: (context, state) => const GoogleAuthView()),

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
                builder: (context, state) => const SupportTicketEntryView(),
                routes: [
                  GoRoute(
                    path: 'list',
                    builder: (context, state) {
                      return TicketListView(argument: supportTicketListArgumentFromExtra(state.extra));
                    },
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

              GoRoute(
                path: 'selfie-reminder-settings',
                builder: (context, state) => const SelfieReminderSettingsScreen(),
              ),

              GoRoute(
                path: 'attendance-grace-settings',
                builder: (context, state) => const AttendanceGraceSettingsView(),
              ),

              ///send notification
              GoRoute(
                path: 'send-notifications',
                builder: (context, state) => const SendNotificationListScreen(),
                routes: [
                  GoRoute(path: 'add-send-notification', builder: (context, state) => const AddSendNotificationView()),
                ],
              ),

              ///send email
              GoRoute(
                path: 'send-emails',
                builder: (context, state) => const SendEmailListScreen(),
                routes: [GoRoute(path: 'add-send-email', builder: (context, state) => const AddSendEmailView())],
              ),

              ///news (company/supervisor - view/create/edit/delete news)
              GoRoute(
                path: 'news',
                builder: (context, state) {
                  final initialListType = state.extra is NewsListType ? state.extra as NewsListType : null;
                  if (initialListType == NewsListType.assigned) {
                    return const MyNewsView();
                  }
                  return const CompanyNewsView();
                },
                routes: [
                  GoRoute(
                    path: 'add-news',
                    builder: (context, state) {
                      NewsData? data;
                      if (state.extra is NewsData?) {
                        data = state.extra as NewsData?;
                      }
                      return AddNewsView(args: data);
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

              ///my-news (assigned news)
              GoRoute(
                path: 'my-news',
                builder: (context, state) => const MyNewsView(),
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

              ///announcements (company/supervisor - view/create/edit/delete announcements)
              GoRoute(
                path: 'announcements',
                builder: (context, state) {
                  final initialListType = state.extra is NewsListType ? state.extra as NewsListType : null;
                  if (initialListType == NewsListType.assigned) {
                    return const MyAnnouncementView();
                  }
                  return const CompanyAnnouncementView();
                },
                routes: [
                  GoRoute(
                    path: 'add-announcement',
                    builder: (context, state) {
                      NewsData? data;
                      if (state.extra is NewsData?) {
                        data = state.extra as NewsData?;
                      }
                      return AddAnnouncementView(args: data);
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

              ///my-announcements (assigned announcements)
              GoRoute(
                path: 'my-announcements',
                builder: (context, state) => const MyAnnouncementView(),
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

GoRoute buildIncidentReportsRoute() {
  return GoRoute(
    path: 'incident-reports',
    builder: (context, state) {
      SiteData? initialSite;
      if (state.extra is SiteData) {
        initialSite = state.extra as SiteData;
      }
      return IncidentReportListScreen(initialSite: initialSite);
    },
    routes: [
      GoRoute(
        path: 'incident-report-details',
        builder: (context, state) {
          IncidentReportResponseData? data;
          int? reportType;
          if (state.extra is IncidentReportDetailsRouteArgs) {
            final args = state.extra as IncidentReportDetailsRouteArgs;
            data = args.report;
            reportType = args.reportType;
          } else if (state.extra is IncidentReportResponseData) {
            data = state.extra as IncidentReportResponseData;
          }
          return IncidentReportDetailsView(args: data ?? const IncidentReportResponseData(), reportType: reportType);
        },
        routes: [
          GoRoute(
            path: 'document-view',
            builder: (context, state) {
              final filePath = state.extra is String ? state.extra as String : '';
              return DocumentView(filePath: filePath);
            },
          ),
        ],
      ),
      GoRoute(
        path: 'document-view',
        builder: (context, state) {
          final filePath = state.extra is String ? state.extra as String : '';
          return DocumentView(filePath: filePath);
        },
      ),
    ],
  );
}

GoRoute buildAssetsRoute() {
  return GoRoute(
    path: 'assets',
    builder: (context, state) => const AssetListScreen(),
    routes: [
      GoRoute(
        path: 'asset-details',
        builder: (context, state) {
          final extra = state.extra;
          return AssetDetailsView(asset: extra is AssetModel ? extra : const AssetModel(id: ''));
        },
      ),
    ],
  );
}

GoRoute buildDeliveryRoute() {
  return GoRoute(
    path: 'delivery',
    builder: (context, state) => const DeliveryListScreen(),
    routes: [
      GoRoute(path: 'types', builder: (context, state) => const DeliveryTypeListView()),
      GoRoute(
        path: 'delivery-details',
        builder: (context, state) {
          final extra = state.extra;
          if (extra is DeliveryRecord) return DeliveryDetailsView(delivery: extra);
          return DeliveryDetailsView(deliveryId: extra is String ? extra : '');
        },
        routes: [
          GoRoute(
            path: 'document-view',
            builder: (context, state) {
              final filePath = state.extra is String ? state.extra as String : '';
              return DocumentView(filePath: filePath);
            },
          ),
        ],
      ),
    ],
  );
}
