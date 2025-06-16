"use client"

import { useState } from "react"
import { Bell } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { NotificationSkeleton } from "./NotificationDropdownSkeleton"

// Static notification data
const staticNotifications = [
  {
    _id: "1",
    senderId: {
      firstName: "John",
      lastName: "Doe",
      profileImage: "/placeholder.svg?height=32&width=32",
    },
    description: "liked your post about React development",
    createdAt: new Date().toISOString(),
    isRead: false,
    type: "like",
  },
  {
    _id: "2",
    senderId: {
      firstName: "Sarah",
      lastName: "Wilson",
      profileImage: "/placeholder.svg?height=32&width=32",
    },
    description: "commented on your project",
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
    isRead: false,
    type: "comment",
  },
  {
    _id: "3",
    senderId: {
      firstName: "Mike",
      lastName: "Johnson",
      profileImage: null,
    },
    description: "started following you",
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // 1 day ago
    isRead: true,
    type: "follow",
  },
  {
    _id: "4",
    senderId: {
      firstName: "Emma",
      lastName: "Davis",
      profileImage: "/placeholder.svg?height=32&width=32",
    },
    description: "mentioned you in a comment",
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // 1 day ago
    isRead: true,
    type: "mention",
  },
  {
    _id: "5",
    senderId: {
      firstName: "Alex",
      lastName: "Brown",
      profileImage: null,
    },
    description: "shared your article",
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), // 2 days ago
    isRead: true,
    type: "share",
  },
]

function formatTime(dateString: string) {
  const date = new Date(dateString)
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
}

function groupNotificationsByTime(notifications: typeof staticNotifications) {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000)

  const groups: { [key: string]: typeof staticNotifications } = {}

  notifications.forEach((notification) => {
    const notificationDate = new Date(notification.createdAt)
    const notificationDay = new Date(
      notificationDate.getFullYear(),
      notificationDate.getMonth(),
      notificationDate.getDate(),
    )

    let groupKey: string
    if (notificationDay.getTime() === today.getTime()) {
      groupKey = "Today"
    } else if (notificationDay.getTime() === yesterday.getTime()) {
      groupKey = "Yesterday"
    } else {
      groupKey = "Earlier"
    }

    if (!groups[groupKey]) {
      groups[groupKey] = []
    }
    groups[groupKey].push(notification)
  })

  return groups
}

export function NotificationDropdown() {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const notifications = staticNotifications
  const unreadCount = notifications.filter((n) => !n.isRead).length
  const groupedNotifications = groupNotificationsByTime(notifications)

  const handleNotificationClick = (notification: (typeof staticNotifications)[0]) => {
    console.log("Clicked notification:", notification)
    // Handle notification click logic here
  }

  const handleViewAll = () => {
    setIsDropdownOpen(false)
    console.log("Navigate to all notifications")
    // Handle view all logic here
  }

  return (
    <DropdownMenu open={isDropdownOpen} onOpenChange={setIsDropdownOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="relative flex-shrink-0 size-8 border-border rounded-full p-0"
        >
          <Bell className="size-[18px]" />
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] size-4 font-bold rounded-full flex items-center justify-center px-0.5">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-[320px]" align="end">
        <DropdownMenuLabel >Notifications</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {isLoading ? (
          <NotificationSkeleton />
        ) : (
          <>
            <DropdownMenuGroup className="p-2 space-y-4 max-h-[360px] overflow-y-auto theme-scrollbar">
              {Object.entries(groupedNotifications).map(([group, groupNotifications]) => (
                <div key={group} className="mb-4">
                  <h4 className="text-xs mb-3 font-medium">{group}</h4>
                  <ul className="space-y-2">
                    {groupNotifications.map((notification) => (
                      <li
                        key={notification._id}
                        onClick={() => handleNotificationClick(notification)}
                        className="cursor-pointer"
                      >
                        <div
                          className={`flex items-start gap-2 ${
                            !notification.isRead ? "bg-black/5 dark:bg-white/5" : ""
                          } p-2 rounded-lg border border-border dark:border-background/50 overflow-hidden hover:bg-muted/50 dark:hover:bg-muted/20 transition-colors`}
                        >
                          <Avatar className="w-8 h-8">
                            <AvatarImage
                              src={notification.senderId.profileImage || undefined}
                              alt={`${notification.senderId.firstName} ${notification.senderId.lastName}`}
                            />
                            <AvatarFallback className="bg-card border border-primary/20">
                              {notification.senderId.firstName?.charAt(0).toUpperCase()}
                              {notification.senderId.lastName?.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="overflow-hidden flex-1">
                            <h5 className="text-xs mb-1 leading-[1.6] truncate">
                              <span className="font-medium">
                                {notification.senderId.firstName} {notification.senderId.lastName}
                              </span>{" "}
                              {notification.description}
                            </h5>
                            <h6 className="text-[10px] text-muted-foreground">{formatTime(notification.createdAt)}</h6>
                          </div>
                          {!notification.isRead && (
                            <div className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0 mt-1" />
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </DropdownMenuGroup>
            {notifications.length > 0 ? (
              <Button size="sm" variant="link" className="flex mx-auto mt-1 mb-2 text-xs" onClick={handleViewAll}>
                View All
              </Button>
            ) : (
              <div className="flex items-center justify-center h-32 text-muted-foreground">No notifications found.</div>
            )}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
