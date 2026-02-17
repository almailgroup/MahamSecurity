import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/core/helper/notification_helper.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/notification_repository.dart';
import 'package:security_saas/src/presentation/logic/notification.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';
import 'package:security_saas/src/utils/log.dart';
import 'package:security_saas/src/utils/subscription_mixin.dart';

final class NotificationBloc extends BaseBloc<NotificationEvent, NotificationState> with StreamSubscriptionMixin {
  GlobalKey<NavigatorState> navigatorKey;

  NotificationBloc(
    this.navigatorKey, {
    required CommonRepository commonRepository,
    required NotificationRepository notificationRepository,
    required LoadingHandler loadingHandler,
  }) : _commonRepository = commonRepository,
       _notificationRepository = notificationRepository,
       _loadingHandler = loadingHandler,
       super(const NotificationInitialState()) {
    on<NotificationInitialize>(_onNotificationInitialize);
    on<NotificationReceived>(_onNotificationReceived);
    on<NotificationOpenedApp>(_onNotificationOpenedApp);
    on<PushNotificationRead>(_onPushNotificationRead);

    addAllSubscriptions([
      _commonRepository.onRemoveMessage.listen(_onRemoveMessage),
      _commonRepository.onRemoteMessageOpenedApp.listen(_onRemoteMessageOpenedApp),
    ]);

    add(const NotificationInitialize());
  }

  static const _categoryGeneralNotification = 'security-saas-notifications';
  static const _androidNotificationIcon = '@mipmap/ic_launcher';

  final CommonRepository _commonRepository;
  late final FlutterLocalNotificationsPlugin _notificationsPlugin = FlutterLocalNotificationsPlugin();
  final LoadingHandler _loadingHandler;
  final NotificationRepository _notificationRepository;

  @override
  Future<void> close() {
    cancelAllSubscriptions();
    return super.close();
  }

  PushNotificationData _getPushNotification(RemoteNotification notification) {
    String? imageUrl;
    if (Platform.isAndroid) imageUrl = notification.android?.imageUrl;
    if (Platform.isIOS) imageUrl = notification.apple?.imageUrl;

    return PushNotificationData(title: notification.title, body: notification.body, imageUrl: imageUrl);
  }

  void _onRemoveMessage(RemoteMessage message) {
    Log.debug('_onFirebaseMessage');
    Log.debug(message.notification?.toMap());
    Log.debug(message.data);

    add(
      NotificationReceived(
        notificationData: message.notification != null ? _getPushNotification(message.notification!) : null,
        payloadData: message.data,
      ),
    );
    if (message.data['notificationType'] == NotificationType.supportTicketChat.value.toString()) {
      EventDispatcher.instance.dispatch(
        UpdateTicketStatus(
          status: int.parse(message.data['status'].toString()),
          ticketId: message.data['ticketId'].toString(),
        ),
      );
    }
  }

  void _onRemoteMessageOpenedApp(RemoteMessage message) {
    Log.debug('_onFirebaseMessageOpenedApp');
    Log.debug(message.notification?.toMap());
    Log.debug(message.data);

    add(
      NotificationOpenedApp(
        notificationData: message.notification != null ? _getPushNotification(message.notification!) : null,
        payloadData: message.data,
      ),
    );
  }

  void _onDidReceiveNotificationResponse(NotificationResponse event) {
    Log.debug('_onDidReceiveNotificationResponse -> $event -> ${event.payload}');
    if (event.payload == null) return;
    final payloadData = jsonDecode(event.payload!);
    Log.debug('notification type ->${payloadData['notificationType']}');
    add(NotificationOpenedApp(payloadData: payloadData as Map<String, dynamic>));
  }

  Future<bool> _resolveNotificationPermission() async {
    final permissionResult = await PermissionHelper.notification.requestPermission();
    return permissionResult == PermissionResult.granted;
  }

  Future<void> _showGeneralNotification({
    required String title,
    String? body,
    Map<String, dynamic> payload = const {},
    bool? isSos,
  }) async {
    Log.debug('_showGeneralNotification called=======>');
    final notificationType = payload['notificationType']?.toString();
    final notificationId = payload.hashCode;

    final hasPermission = await _resolveNotificationPermission();
    Log.debug('_showGeneralNotification called=======>$hasPermission');

    if (!hasPermission) return;

    final androidDetails = AndroidNotificationDetails(
      _categoryGeneralNotification,
      'General Notifications',
      icon: _androidNotificationIcon,
      groupKey: notificationType,
      playSound: true,
      styleInformation: BigTextStyleInformation(body ?? ''),
    );
    final iosDetails = const DarwinNotificationDetails(
      categoryIdentifier: _categoryGeneralNotification,
      presentAlert: true,
      presentSound: true,
    );
    final notificationDetails = NotificationDetails(android: androidDetails, iOS: iosDetails);

    await _notificationsPlugin.show(notificationId, title, body, notificationDetails, payload: jsonEncode(payload));
    return;
  }

  FutureOr<void> _onNotificationInitialize(NotificationInitialize event, Emitter<NotificationState> emit) async {
    await _resolveNotificationPermission();
    _commonRepository.initialMessage.then((value) {
      if (value != null) _onRemoteMessageOpenedApp(value);
    });
    const androidSettings = AndroidInitializationSettings(_androidNotificationIcon);
    const iosSettings = DarwinInitializationSettings(
      requestAlertPermission: true,
      requestBadgePermission: true,
      requestSoundPermission: true,
      notificationCategories: [
        DarwinNotificationCategory(
          _categoryGeneralNotification,
          options: {DarwinNotificationCategoryOption.allowAnnouncement},
        ),
      ],
    );
    const settings = InitializationSettings(android: androidSettings, iOS: iosSettings);
    await _notificationsPlugin.initialize(
      settings,
      onDidReceiveNotificationResponse: _onDidReceiveNotificationResponse,
    );
    _notificationsPlugin
        .resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()
        ?.createNotificationChannel(
          const AndroidNotificationChannel(
            _categoryGeneralNotification,
            'General Notifications',
            importance: Importance.max,
            playSound: true,
          ),
        );
    if (Platform.isIOS) {
      await _notificationsPlugin
          .resolvePlatformSpecificImplementation<IOSFlutterLocalNotificationsPlugin>()
          ?.requestPermissions(alert: true, badge: true, sound: true);
    }

    _notificationsPlugin.getNotificationAppLaunchDetails().then((value) {
      if (value != null && value.didNotificationLaunchApp && value.notificationResponse != null) {
        _onDidReceiveNotificationResponse(value.notificationResponse!);
      }
    });
    await setupNotificationChannel();
  }

  final FlutterLocalNotificationsPlugin flutterLocalNotificationsPlugin = FlutterLocalNotificationsPlugin();

  Future<void> setupNotificationChannel() async {
    const AndroidNotificationChannel channel = AndroidNotificationChannel(
      'emergency_channel', // ID must match the one in your show()
      'Emergency Alerts',
      description: 'Channel for emergency alerts',
      importance: Importance.max,
      playSound: true,
      sound: RawResourceAndroidNotificationSound('emergency_alert'),
    );

    await flutterLocalNotificationsPlugin
        .resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()
        ?.createNotificationChannel(channel);
  }

  void _onNotificationReceived(NotificationReceived event, Emitter<NotificationState> emit) {
    Log.debug('_onNotificationReceived called====>');
    if (event.notificationData?.title != null) {
      // if (event.notificationData?.title != null && event.notificationData!.title!.contains('SOS')) {
      //   flutterLocalNotificationsPlugin.show(
      //     0,
      //     event.notificationData?.title ?? 'Alert Notification',
      //     event.notificationData?.body,
      //     NotificationDetails(
      //       android: AndroidNotificationDetails(
      //         'emergency_channel',
      //         'Emergency Alerts',
      //         channelDescription: 'Channel for emergency alerts',
      //         playSound: true,
      //         sound: const RawResourceAndroidNotificationSound('emergency_alert'),
      //         importance: Importance.max,
      //         priority: Priority.high,
      //         icon: _androidNotificationIcon,
      //         styleInformation: BigTextStyleInformation(event.notificationData?.body ?? ''),
      //       ),
      //       iOS: const DarwinNotificationDetails(presentAlert: true, presentSound: true, sound: 'emergency_alert.caf'),
      //     ),
      //   );
      //   return;
      // }
      _showGeneralNotification(
        title: event.notificationData?.title ?? 'Alert Notification',
        body: event.notificationData?.body,
        payload: event.payloadData ?? {},
        isSos: (event.notificationData?.title != null && event.notificationData!.title!.contains('SOS')),
      );
    }
  }

  FutureOr<void> _onNotificationOpenedApp(NotificationOpenedApp event, Emitter<NotificationState> emit) {
    final data = event.payloadData;
    final ctx = navigatorKey.currentContext;

    if (ctx == null || !ctx.mounted || data == null) return null;

    final notificationTypeRaw = data['notificationType'] as String?;
    final notificationId = data['notificationId'] as String?;

    String? subject;
    String? supportTicketId;
    String? status;
    String? userType;

    final typeValue = int.tryParse(notificationTypeRaw ?? '');

    final type = NotificationType.values.firstWhere((e) => e.value == typeValue);

    if (type == NotificationType.supportTicketChat) {
      subject = data['subject'] as String?;
      supportTicketId = data['ticketId'] as String?;
      status = data['status'] as String?;
      userType = data['userType'] as String?;
    }

    Log.debug('Background Notification called');

    void handleOnTap() {
      NotificationHelper.handleNotificationTap(
        context: ctx,
        type: type,
        subject: subject,
        supportTicketId: supportTicketId,
        status: status,
        userType: userType,
      );
    }

    if (notificationId == null) {
      handleOnTap();
    } else {
      add(PushNotificationRead(onSuccess: handleOnTap, notificationId: notificationId));
    }
  }

  Future<void> _onPushNotificationRead(PushNotificationRead event, Emitter<NotificationState> emit) async {
    try {
      final result = await processRequest(() {
        return _notificationRepository.readSingleNotification(notificationId: event.notificationId);
      }, loadingHandler: (val) => _loadingHandler.handleLoading(false));
      if (result ?? false) {
        event.onSuccess.call();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
