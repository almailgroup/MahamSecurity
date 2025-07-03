import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_quill/flutter_quill.dart';
import 'package:security_saas/src/app/app.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/utils/log.dart';
import 'routes/routes.dart';

class SecuritySaasApp extends StatefulWidget {
  const SecuritySaasApp({super.key});

  static SecuritySaasAppState of(BuildContext context) {
    final state = context.findAncestorStateOfType<SecuritySaasAppState>();
    assert(state != null, 'No SecuritySaasApp found in context!');
    return state!;
  }

  @override
  State<SecuritySaasApp> createState() => SecuritySaasAppState();
}

class SecuritySaasAppState extends State<SecuritySaasApp> {
  final GlobalKey<NavigatorState> navigatorKey = GlobalKey();
  final RouteObserver routeObserver = RouteObserver();
  late final AppRoutes _appRouteGenerator;

  @override
  void initState() {
    super.initState();
    Bloc.observer = AppBlocObserver(navigatorKey);

    final userProfileState = context.read<UserProfileBloc>().state;
    _appRouteGenerator = AppRoutes(navigatorKey: navigatorKey, userAuthorized: userProfileState.isUserAuthorized);

    if (userProfileState.isUserAuthorized) {
      context.read<UserProfileBloc>().add(const FetchUserProfile());
    }
    context.read<NotificationBloc>().add(const NotificationInitialize());
  }

  void _onUserAuthorizedStatusChanged(BuildContext context, UserProfileState state) {
    _appRouteGenerator.userAuthorized = state.isUserAuthorized;
  }

  void _onNotificationStateChanged(BuildContext context, NotificationState state) {
    switch (state) {
      case InitialNotificationState():
        Log.debug('InitialNotificationState');
        break;
      case UserSubscriptionNotification():
        Log.debug('UserSubscriptionNotification');
      // Log.debug('context.currentPath==>${context.currentPath}');
      // context.go('/home/profile/task-list');
      // context.read<SubscriptionsBloc>().add(const FetchActiveSubscriptionPlan());
      case UserPointsPurchaseNotification():
        Log.debug('UserPointsPurchaseNotification');
      // context.read<UserPointsBloc>().add(const FetchUserAvailablePoints());
    }
  }

  @override
  Widget build(BuildContext context) {
    final language = context.select<LocalizationBloc, Language>((value) => value.state.selectedLanguage);
    final themes = SecuritySaasAppTheme(context);

    return MultiBlocListener(
      listeners: [
        BlocListener<UserProfileBloc, UserProfileState>(
          listenWhen: (previous, current) => previous.isUserAuthorized != current.isUserAuthorized,
          listener: _onUserAuthorizedStatusChanged,
        ),
        BlocListener<NotificationBloc, NotificationState>(listener: _onNotificationStateChanged),
      ],
      child: MaterialApp.router(
        debugShowCheckedModeBanner: false,
        restorationScopeId: 'security_saas',
        onGenerateTitle: (context) => AppLocalizations.of(context).appName,
        themeMode: ThemeMode.light,
        theme: themes.lightTheme,
        locale: Locale(language.languageCode),
        supportedLocales: AppLocalizations.delegate.supportedLocales,
        routerConfig: _appRouteGenerator.routerConfig,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          GlobalMaterialLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          FlutterQuillLocalizations.delegate,
        ],
        builder: (context, child) {
          return MediaQuery(data: MediaQuery.of(context).copyWith(textScaler: TextScaler.noScaling), child: child!);
        },
      ),
    );
  }
}
