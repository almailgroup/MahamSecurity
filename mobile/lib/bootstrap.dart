import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:path_provider/path_provider.dart';
import 'package:security_saas/src/data/repository/account_delete_request_repository.dart';
import 'package:security_saas/src/data/repository/announcement_repository.dart';
import 'package:security_saas/src/data/repository/attendance_approval_repository.dart';
import 'package:security_saas/src/data/repository/attendance_repository.dart';
import 'package:security_saas/src/data/repository/dashboard_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/instruction_repository.dart';
import 'package:security_saas/src/data/repository/leave_repository.dart';
import 'package:security_saas/src/data/repository/news_repository.dart';
import 'package:security_saas/src/data/repository/notification_repository.dart';
import 'package:security_saas/src/data/repository/peer_verification_repository.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/data/repository/profile_update_request_repository.dart';
import 'package:security_saas/src/data/repository/role_permission_repository.dart';
import 'package:security_saas/src/data/repository/send_email_repository.dart';
import 'package:security_saas/src/data/repository/send_notification_repository.dart';
import 'package:security_saas/src/data/repository/setting_repository.dart';
import 'package:security_saas/src/data/repository/shifting_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/repository/support_repository.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/logic/dashboard_summary/dashboard_summary.dart';
import 'package:security_saas/src/presentation/ui/sos/logic/sos_bloc.dart';
import 'package:security_saas/src/theme/theme_bloc.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';

import 'src/core/core.dart';
import 'src/data/data.dart';
import 'src/presentation/presentation.dart';
import 'src/utils/loading_dialog_handler.dart';
import 'src/utils/log.dart';

typedef AsyncAppBuilder = FutureOr<Widget> Function();

Future<void> bootstrap(AsyncAppBuilder builder, {required GlobalKey<NavigatorState> navigatorKey}) async {
  return runZonedGuarded(
    () async {
      WidgetsFlutterBinding.ensureInitialized();
      final dependencyHelper = DependencyHelper.instance;
      await dependencyHelper.initialize();
      await _configureHydratedBloc();
      _configureSystemUi().ignore();
      final themeMode = DependencyHelper.instance<LocalStorageService>().themeMode;
      final primaryColorKey = DependencyHelper.instance<LocalStorageService>().primaryColorKey;

      final app = await builder();
      runApp(
        MultiRepositoryProvider(
          providers: [
            RepositoryProvider(
              create: (context) => AuthRepository(
                localStorageService: dependencyHelper.get(),

                apiClientService: dependencyHelper.get(),
                firebaseService: dependencyHelper.get(),
                environment: dependencyHelper.get(),
              ),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(create: (context) => dependencyHelper<AmazonRepository>()),
            RepositoryProvider(
              create: (context) => UserRepository(
                localStorageService: dependencyHelper.get(),
                apiClientService: dependencyHelper.get(),
                firebaseService: dependencyHelper.get(),
              ),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => CommonRepository(
                localStorageService: dependencyHelper.get(),
                apiClientService: dependencyHelper.get(),
                firebaseService: dependencyHelper.get(),
                environment: dependencyHelper.get(),
              ),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) =>
                  CompanyRepository(apiClientService: dependencyHelper.get(), environment: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => GuardRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => SupportRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => ShiftingRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => InstructionRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => SettingRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => AttendanceRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => LeaveRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => TaskRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => RolePermissionRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => SiteSupervisorRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => NotificationRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => SendNotificationRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => SendEmailRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => NewsRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => AnnouncementRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => ProfileUpdateRequestRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => AccountDeleteRequestRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) =>
                  AttendanceApprovalRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => PenaltyRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => PeerVerificationRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => AssetRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => DeliveryRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => DashboardRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
            RepositoryProvider(
              create: (context) => PolicyRepository(apiClientService: dependencyHelper.get()),
              dispose: (value) => value.dispose(),
            ),
          ],
          child: MultiBlocProvider(
            providers: [
              BlocProvider(
                create: (context) => LocalizationBloc.fromSystem(
                  localizationsDelegate: AppLocalizations.delegate,
                  commonRepository: RepositoryProvider.of(context),
                ),
              ),
              BlocProvider(create: (context) => AppVersionBloc(commonRepository: RepositoryProvider.of(context))),
              BlocProvider(
                create: (context) => NotificationBloc(
                  navigatorKey,
                  commonRepository: RepositoryProvider.of(context),
                  notificationRepository: RepositoryProvider.of(context),
                  loadingHandler: LoadingDialogHandler(context: context),
                ),
              ),
              BlocProvider(
                create: (context) =>
                    UserProfileBloc(userRepository: RepositoryProvider.of(context))..add(const GetCurrentUser()),
              ),
              BlocProvider(
                create: (context) => MainNavigationBloc(
                  socketClientService: DependencyHelper.instance.get(),
                  localStorageService: DependencyHelper.instance.get(),
                  authRepository: RepositoryProvider.of(context),
                  loadingHandler: LoadingDialogHandler(context: context),
                ),
              ),
              BlocProvider(
                create: (context) => ThemeBloc(
                  themeMode: themeMode,
                  selectedThemeColor: primaryColorKey,
                  commonRepository: RepositoryProvider.of(context),
                ),
                lazy: false,
              ),
              BlocProvider(create: (context) => SosBloc(guardRepository: RepositoryProvider.of(context))),
              BlocProvider(
                create: (context) => DashboardSummaryBloc(
                  dashboardRepository: RepositoryProvider.of(context),
                  userRepository: RepositoryProvider.of(context),
                ),
              ),
            ],
            child: app,
          ),
        ),
      );
    },
    (error, stackTrace) {
      Log.debug(error);
      Log.debug(stackTrace);
    },
  );
}

Future<void> _configureSystemUi() async {
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarBrightness: Brightness.dark,
      statusBarIconBrightness: Brightness.dark,
      systemNavigationBarColor: Colors.transparent,
      systemNavigationBarDividerColor: Colors.transparent,
      systemNavigationBarIconBrightness: Brightness.dark,
      systemNavigationBarContrastEnforced: false,
      systemStatusBarContrastEnforced: false,
    ),
  );
  await SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
}

Future<void> _configureHydratedBloc() async {
  final temporaryDirectory = await getTemporaryDirectory();
  HydratedBloc.storage = await HydratedStorage.build(
    storageDirectory: HydratedStorageDirectory(temporaryDirectory.path),
  );
}
